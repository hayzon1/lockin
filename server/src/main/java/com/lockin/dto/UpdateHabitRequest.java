package com.lockin.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class UpdateHabitRequest {

    @NotBlank(message = "Habit name is required")
    @Size(max = 128, message = "Habit name cannot exceed 128 characters")
    private String name;

    private String description;

    @Size(max = 64, message = "Category cannot exceed 64 characters")
    private String category;

    private Integer displayOrder;

    /** Optional. Null means leave as it is. An empty string clears it. */
    @Size(max = 200, message = "Two-minute version cannot exceed 200 characters")
    private String twoMinuteVersion;

    @Size(max = 200, message = "Cue cannot exceed 200 characters")
    private String habitStackCue;

    /** Optional. How many ticks make the habit complete in a day (1 to 12). */
    private Integer targetCount;

    /** Optional. Null means unchanged, an empty list clears the names. */
    private java.util.List<String> checkpoints;

    public UpdateHabitRequest() {}

    public UpdateHabitRequest(String name, String description, String category, Integer displayOrder) {
        this.name = name;
        this.description = description;
        this.category = category;
        this.displayOrder = displayOrder;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public String getCategory() {
        return category;
    }

    public void setCategory(String category) {
        this.category = category;
    }

    public String getTwoMinuteVersion() { return twoMinuteVersion; }
    public void setTwoMinuteVersion(String v) { this.twoMinuteVersion = v; }
    public String getHabitStackCue() { return habitStackCue; }
    public void setHabitStackCue(String v) { this.habitStackCue = v; }
    public Integer getTargetCount() { return targetCount; }
    public void setTargetCount(Integer v) { this.targetCount = v; }
    public java.util.List<String> getCheckpoints() { return checkpoints; }
    public void setCheckpoints(java.util.List<String> v) { this.checkpoints = v; }

    public Integer getDisplayOrder() {
        return displayOrder;
    }

    public void setDisplayOrder(Integer displayOrder) {
        this.displayOrder = displayOrder;
    }
}
