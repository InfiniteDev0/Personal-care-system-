package com.dewlane.api.controller;

import com.dewlane.api.dto.event.EventRequest;
import com.dewlane.api.security.AuthUser;
import com.dewlane.api.service.ClickstreamService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Clickstream", description = "Views, searches and recommendation clicks from the site")
@RestController
@RequestMapping("/api/events")
@RequiredArgsConstructor
public class EventController {

    private final ClickstreamService clickstream;

    @Operation(summary = "Log a click. Guests allowed; with a token it is tied to the customer.")
    @PostMapping
    @ResponseStatus(HttpStatus.ACCEPTED)
    public void log(@AuthenticationPrincipal AuthUser me, @Valid @RequestBody EventRequest req,
            @RequestHeader(value = HttpHeaders.USER_AGENT, required = false) String userAgent) {
        clickstream.log(me == null ? null : me.id(), req, userAgent);
    }
}
