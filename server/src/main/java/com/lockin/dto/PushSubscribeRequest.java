package com.lockin.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

/** Same shape as the browser's PushSubscription.toJSON(). */
public record PushSubscribeRequest(
        @NotBlank String endpoint,
        @NotNull @Valid Keys keys
) {
    public record Keys(@NotBlank String p256dh, @NotBlank String auth) {}
}
