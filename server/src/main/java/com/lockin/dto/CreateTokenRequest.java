package com.lockin.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.util.List;

public class CreateTokenRequest {

    @NotBlank(message = "Token name is required")
    @Size(max = 100, message = "Token name cannot exceed 100 characters")
    private String name;

    /** Subset of ["read", "checkin"]. Defaults to ["read"] when omitted. */
    private List<String> scopes;

    public CreateTokenRequest() {}

    public CreateTokenRequest(String name, List<String> scopes) {
        this.name = name;
        this.scopes = scopes;
    }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public List<String> getScopes() { return scopes; }
    public void setScopes(List<String> scopes) { this.scopes = scopes; }
}
