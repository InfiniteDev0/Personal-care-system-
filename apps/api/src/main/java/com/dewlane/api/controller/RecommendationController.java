package com.dewlane.api.controller;

import com.dewlane.api.dto.recommendation.Recommendations;
import com.dewlane.api.dto.user.MyOffer;
import com.dewlane.api.security.AuthUser;
import com.dewlane.api.service.RecommendationService;
import com.dewlane.api.service.admin.RetentionService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** The AI for the logged-in customer: personal picks and the discount codes waiting for them. */
@Tag(name = "For you", description = "Recommendations and retention offers for the logged-in customer")
@RestController
@RequiredArgsConstructor
public class RecommendationController {

    private final RecommendationService recommendations;
    private final RetentionService retention;

    @Operation(summary = "Recommended For You (AI picks; best sellers when the AI is off)")
    @GetMapping("/api/recommendations")
    public Recommendations forMe(@AuthenticationPrincipal AuthUser me, @RequestParam(defaultValue = "8") int k) {
        return recommendations.forCustomer(me.id(), k);
    }

    @Operation(summary = "My discount codes that can still be used")
    @GetMapping("/api/user/offers")
    public List<MyOffer> myOffers(@AuthenticationPrincipal AuthUser me) {
        return retention.mine(me.id());
    }

    @Operation(summary = "Seen: stop showing this offer's banner (the code still works at checkout)")
    @PostMapping("/api/user/offers/{id}/seen")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void seen(@AuthenticationPrincipal AuthUser me, @PathVariable Long id) {
        retention.markSeen(me.id(), id);
    }
}
