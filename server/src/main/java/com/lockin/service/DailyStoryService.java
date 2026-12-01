package com.lockin.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.lockin.dto.DailyChecklistItemDto;
import com.lockin.dto.DailyChecklistResponse;
import com.lockin.dto.DailyStoryDto;
import com.lockin.dto.TodoTaskDto;
import com.lockin.entity.DailyStoryEntity;
import com.lockin.entity.UserEntity;
import com.lockin.exception.AppException;
import com.lockin.repository.DailyStoryRepository;
import com.lockin.repository.UserRepository;
import com.lockin.security.UserPrincipal;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * Turns one day of habits and tasks into a short story.
 * Not transactional on purpose: the AI call can take a while and must not hold a database connection.
 */
@Service
public class DailyStoryService {

    private static final Logger log = LoggerFactory.getLogger(DailyStoryService.class);

    private record Day(String nickname, LocalDate date, List<DailyChecklistItemDto> habits, List<TodoTaskDto> tasks) {
        int habitsDone() { return (int) habits.stream().filter(DailyChecklistItemDto::isCompleted).count(); }
        int tasksDone() { return (int) tasks.stream().filter(TodoTaskDto::isCompleted).count(); }
    }

    private record Draft(String headline, String body, String provider) {}

    private final String geminiApiKey;
    private final String geminiModel;
    private final DailyStoryRepository storyRepository;
    private final UserRepository userRepository;
    private final DailyTrackingService dailyTrackingService;
    private final TodoTaskService todoTaskService;
    private final ObjectMapper objectMapper;
    private final HttpClient aiClient;

    public DailyStoryService(
            @Value("${app.ai.gemini-api-key:}") String geminiApiKey,
            @Value("${app.ai.gemini-model:gemini-3-flash-preview}") String geminiModel,
            DailyStoryRepository storyRepository,
            UserRepository userRepository,
            DailyTrackingService dailyTrackingService,
            TodoTaskService todoTaskService,
            ObjectMapper objectMapper
    ) {
        this.geminiApiKey = geminiApiKey != null ? geminiApiKey.trim() : "";
        this.geminiModel = geminiModel != null && !geminiModel.isBlank() ? geminiModel.trim() : "gemini-3-flash-preview";
        this.storyRepository = storyRepository;
        this.userRepository = userRepository;
        this.dailyTrackingService = dailyTrackingService;
        this.todoTaskService = todoTaskService;
        this.objectMapper = objectMapper;
        this.aiClient = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();
    }

    /** The saved story for a day, or empty if none has been made yet. */
    public Optional<DailyStoryDto> get(UserPrincipal principal, LocalDate date) {
        Optional<DailyStoryEntity> saved = storyRepository.findByUserIdAndStoryDate(principal.getId(), date);
        if (saved.isEmpty()) return Optional.empty();
        return Optional.of(toDto(saved.get(), loadDay(principal, date)));
    }

    /** Writes a new story for the day, replacing the old one if there is one. */
    public DailyStoryDto generate(UserPrincipal principal, LocalDate date) {
        if (date.isAfter(LocalDate.now().plusDays(1))) {
            throw new AppException("A story can only be told for today or a day that has passed", HttpStatus.BAD_REQUEST);
        }
        Day day = loadDay(principal, date);
        if (day.habits().isEmpty() && day.tasks().isEmpty()) {
            throw new AppException("There is nothing to tell for this day yet. Add a habit or a task first.", HttpStatus.BAD_REQUEST);
        }
        if (day.habitsDone() + day.tasksDone() == 0 && date.isAfter(LocalDate.now())) {
            throw new AppException("Come back once the day has started", HttpStatus.BAD_REQUEST);
        }

        Draft draft = null;
        if (!geminiApiKey.isBlank()) {
            try {
                draft = callGemini(day);
            } catch (Exception ex) {
                log.warn("Gemini daily story failed, using the built-in story: {}", ex.getMessage());
            }
        }
        if (draft == null) draft = builtIn(day);

        DailyStoryEntity entity = storyRepository.findByUserIdAndStoryDate(principal.getId(), date)
                .orElseGet(DailyStoryEntity::new);
        entity.setUserId(principal.getId());
        entity.setStoryDate(date);
        entity.setHeadline(truncate(draft.headline(), 120));
        entity.setBody(draft.body());
        entity.setProvider(draft.provider());
        entity.setUpdatedAt(Instant.now());
        return toDto(storyRepository.save(entity), day);
    }

    // ---------------------------------------------------------------- data

    private Day loadDay(UserPrincipal principal, LocalDate date) {
        DailyChecklistResponse checklist = dailyTrackingService.getDailyChecklist(principal, date);
        List<DailyChecklistItemDto> habits = checklist.getHabits() != null ? checklist.getHabits() : List.of();
        List<TodoTaskDto> tasks = todoTaskService.getTasks(principal, date, null);
        String nickname = userRepository.findById(principal.getId())
                .map(UserEntity::getFullName)
                .filter(n -> n != null && !n.isBlank())
                .orElse("You");
        return new Day(nickname, date, habits, tasks);
    }

    private DailyStoryDto toDto(DailyStoryEntity e, Day day) {
        List<String> done = new ArrayList<>();
        day.habits().stream().filter(DailyChecklistItemDto::isCompleted).forEach(h -> done.add(h.getName()));
        day.tasks().stream().filter(TodoTaskDto::isCompleted).forEach(t -> done.add(t.getTitle()));
        return new DailyStoryDto(
                e.getStoryDate(), e.getHeadline(), e.getBody(), e.getProvider(),
                day.habitsDone(), day.habits().size(), day.tasksDone(), day.tasks().size(),
                done.size() > 6 ? done.subList(0, 6) : done
        );
    }

    // ---------------------------------------------------------------- story writing

    private Draft callGemini(Day day) throws Exception {
        StringBuilder facts = new StringBuilder();
        facts.append("Habits:\n");
        if (day.habits().isEmpty()) facts.append("- none planned\n");
        for (DailyChecklistItemDto h : day.habits()) {
            facts.append("- ").append(h.getName()).append(h.isCompleted() ? " (done)" : " (not done)");
            if (h.getGoalTitle() != null && !h.getGoalTitle().isBlank()) facts.append(", for the goal: ").append(h.getGoalTitle());
            facts.append('\n');
        }
        facts.append("Tasks:\n");
        if (day.tasks().isEmpty()) facts.append("- none planned\n");
        for (TodoTaskDto t : day.tasks()) {
            facts.append("- ").append(t.getTitle()).append(t.isCompleted() ? " (done)" : " (not done)").append('\n');
        }

        String prompt = """
                You write a short, warm story of one person's day for a habit tracking app. The person will share it as a picture card.

                Name: %s
                Date: %s
                %s
                Rules:
                - Write 3 to 4 short sentences, at most 320 characters in total, in the second person ("You ...").
                - Use only the facts above. Do not invent events, feelings about other people, places, or numbers.
                - Mention the real things that were done. If some things were not done, be kind and honest about it in one short clause, without guilt.
                - If nothing was done, write a gentle story about a quiet day and tomorrow's fresh start.
                - Plain, simple English. No em dashes. No emojis. No hashtags.
                - Also write a headline of at most 50 characters.

                Return ONLY JSON: {"headline": "...", "story": "..."}
                """.formatted(day.nickname(), day.date(), facts);

        String model = geminiModel;
        JsonNode root = null;
        Exception last = null;
        for (String m : new String[]{model, "gemini-3.5-flash-lite"}) {
            try {
                root = send(m, prompt);
                break;
            } catch (Exception ex) {
                last = ex;
            }
        }
        if (root == null) throw last != null ? last : new IllegalStateException("No Gemini answer");

        StringBuilder text = new StringBuilder();
        for (JsonNode part : root.path("candidates").path(0).path("content").path("parts")) {
            text.append(part.path("text").asText(""));
        }
        String raw = text.toString();
        int start = raw.indexOf('{');
        int end = raw.lastIndexOf('}');
        if (start < 0 || end <= start) throw new IllegalStateException("Gemini returned no JSON");
        JsonNode json = objectMapper.readTree(raw.substring(start, end + 1));
        String headline = json.path("headline").asText("").trim();
        String story = json.path("story").asText("").trim();
        if (headline.isBlank() || story.isBlank()) throw new IllegalStateException("Gemini story was empty");
        return new Draft(clean(headline), clean(truncate(story, 420)), "GEMINI");
    }

    private JsonNode send(String model, String prompt) throws Exception {
        Map<String, Object> body = Map.of(
                "contents", List.of(Map.of("parts", List.of(Map.of("text", prompt)))),
                "generationConfig", Map.of(
                        "temperature", 0.8,
                        "maxOutputTokens", 2000,
                        "responseMimeType", "application/json"
                )
        );
        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create("https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent"))
                .timeout(Duration.ofSeconds(40))
                .header("Content-Type", "application/json")
                .header("x-goog-api-key", geminiApiKey)
                .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(body)))
                .build();
        HttpResponse<String> response = aiClient.send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() < 200 || response.statusCode() >= 300) {
            throw new IllegalStateException("Gemini HTTP status " + response.statusCode());
        }
        return objectMapper.readTree(response.body());
    }

    /** A plain story from the facts alone, used when the AI is off or fails. */
    private Draft builtIn(Day day) {
        List<String> doneHabits = day.habits().stream().filter(DailyChecklistItemDto::isCompleted).map(DailyChecklistItemDto::getName).toList();
        List<String> doneTasks = day.tasks().stream().filter(TodoTaskDto::isCompleted).map(TodoTaskDto::getTitle).toList();
        int missed = (day.habits().size() - doneHabits.size()) + (day.tasks().size() - doneTasks.size());
        List<String> done = new ArrayList<>(doneHabits);
        done.addAll(doneTasks);

        String headline;
        StringBuilder story = new StringBuilder();
        if (done.isEmpty()) {
            headline = "A quiet day";
            story.append("Today was a quiet one. Nothing was ticked off, and that is okay. Tomorrow is a fresh page, and one small step is enough to begin.");
        } else {
            headline = missed == 0 ? "Locked in" : "You showed up";
            story.append("You showed up today. ");
            story.append(joinNatural(done.size() > 3 ? done.subList(0, 3) : done)).append(done.size() > 3 ? " and more" : "").append(" got done. ");
            story.append(missed == 0 ? "Everything you planned is finished. Well done." : "A few things are left, and they can wait for tomorrow.");
        }
        return new Draft(headline, truncate(story.toString(), 420), "BUILT_IN");
    }

    private static String joinNatural(List<String> items) {
        if (items.size() == 1) return items.get(0);
        if (items.size() == 2) return items.get(0) + " and " + items.get(1);
        return String.join(", ", items.subList(0, items.size() - 1)) + " and " + items.get(items.size() - 1);
    }

    private static String clean(String s) {
        return s.replace("—", ",").replace("–", "-").trim();
    }

    private static String truncate(String s, int max) {
        if (s == null) return "";
        return s.length() <= max ? s : s.substring(0, max - 1).trim() + "…";
    }
}
