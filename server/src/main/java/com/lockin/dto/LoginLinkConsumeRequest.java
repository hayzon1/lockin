package com.lockin.dto;

import jakarta.validation.constraints.NotBlank;

public class LoginLinkConsumeRequest {

    @NotBlank(message = "Sign-in token is required")
    private String token;

    public LoginLinkConsumeRequest() {}

    public String getToken() { return token; }
    public void setToken(String token) { this.token = token; }
}
