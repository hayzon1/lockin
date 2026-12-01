package com.lockin.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

/** Looks up the five daily prayer times for a city (Aladhan API) and keeps them for the day. */
@Service
public class PrayerTimesService {

    private static final Logger log = LoggerFactory.getLogger(PrayerTimesService.class);
    public static final String[] PRAYERS = {"Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"};

    /** Prayer name to the moment it starts. */
    public record Day(Map<String, Instant> times) {}

    private final ObjectMapper objectMapper;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(8)).build();
    private final Map<String, Day> cache = new ConcurrentHashMap<>();

    public PrayerTimesService(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    /** Times for the city on that date. Date is the date in the city, so pass the user's local date. */
    public Optional<Day> forDay(String city, String country, LocalDate date) {
        if (city == null || city.isBlank() || country == null || country.isBlank()) return Optional.empty();
        String key = (city.trim() + "|" + country.trim() + "|" + date).toLowerCase();
        Day cached = cache.get(key);
        if (cached != null) return Optional.of(cached);
        try {
            String url = "https://api.aladhan.com/v1/timingsByCity/"
                    + date.format(DateTimeFormatter.ofPattern("dd-MM-yyyy"))
                    + "?city=" + URLEncoder.encode(city.trim(), StandardCharsets.UTF_8)
                    + "&country=" + URLEncoder.encode(country.trim(), StandardCharsets.UTF_8);
            HttpResponse<String> res = http.send(
                    HttpRequest.newBuilder(URI.create(url)).timeout(Duration.ofSeconds(10)).GET().build(),
                    HttpResponse.BodyHandlers.ofString());
            if (res.statusCode() != 200) {
                log.warn("Prayer times lookup answered HTTP {}", res.statusCode());
                return Optional.empty();
            }
            JsonNode data = objectMapper.readTree(res.body()).path("data");
            JsonNode timings = data.path("timings");
            ZoneId zone = ZoneId.of(data.path("meta").path("timezone").asText("UTC"));
            Map<String, Instant> out = new LinkedHashMap<>();
            for (String name : PRAYERS) {
                String raw = timings.path(name).asText("");
                if (raw.length() < 5) return Optional.empty();
                out.put(name, date.atTime(LocalTime.parse(raw.substring(0, 5))).atZone(zone).toInstant());
            }
            Day day = new Day(out);
            cache.keySet().removeIf(k -> !k.endsWith("|" + date)); // keep only today's
            cache.put(key, day);
            return Optional.of(day);
        } catch (Exception ex) {
            log.warn("Could not get prayer times for {}: {}", city, ex.getMessage());
            return Optional.empty();
        }
    }
}
