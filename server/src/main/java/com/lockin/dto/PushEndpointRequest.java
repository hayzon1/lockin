package com.lockin.dto;

import jakarta.validation.constraints.NotBlank;

public record PushEndpointRequest(@NotBlank String endpoint) {}
