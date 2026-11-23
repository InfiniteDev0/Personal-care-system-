package com.dewlane.api.controller.admin;

import com.dewlane.api.dto.admin.ChurnRow;
import com.dewlane.api.dto.admin.ChurnSummary;
import com.dewlane.api.dto.admin.ModelHealth;
import com.dewlane.api.dto.admin.OfferRow;
import com.dewlane.api.dto.admin.SendOffersRequest;
import com.dewlane.api.dto.admin.SendOffersResult;
import com.dewlane.api.dto.common.PageResponse;
import com.dewlane.api.security.AuthUser;
import com.dewlane.api.service.admin.ChurnService;
import com.dewlane.api.service.admin.ModelHealthService;
import com.dewlane.api.service.admin.RetentionService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** The AI in the manager's office: churn risk, retention offers and Model Health. */
@Tag(name = "Admin · AI")
@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminChurnController {

    private final ChurnService churn;
    private final RetentionService retention;
    private final ModelHealthService models;

    @Operation(summary = "Customers by churn risk, riskiest first (risk = HIGH, MEDIUM, LOW or ALL; q = name, email or city)")
    @GetMapping("/churn")
    public PageResponse<ChurnRow> churn(@RequestParam(required = false) String risk, @RequestParam(required = false) String q,
            @RequestParam(required = false) Integer page, @RequestParam(required = false) Integer size) {
        return churn.list(risk, q, page, size);
    }

    @Operation(summary = "The latest scoring run: when, which model, how many at each level")
    @GetMapping("/churn/summary")
    public ChurnSummary summary() {
        return churn.summary();
    }

    @Operation(summary = "Rescore every customer now (asks the AI server, ~20 s). 503 if the AI server is off.")
    @PostMapping("/churn/run")
    public ResponseEntity<ChurnService.RunResult> run() {
        ChurnService.RunResult r = churn.runScoring();
        return ResponseEntity.status(r.ok() ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE).body(r);
    }

    @Operation(summary = "Send a retention discount code to these customers (one waiting code per customer)")
    @PostMapping("/offers")
    @ResponseStatus(HttpStatus.CREATED)
    public SendOffersResult send(@AuthenticationPrincipal AuthUser me, @Valid @RequestBody SendOffersRequest req) {
        return retention.send(me.id(), req);
    }

    @Operation(summary = "Retention offers, newest first (status = SENT, REDEEMED, EXPIRED, CANCELLED or ALL)")
    @GetMapping("/offers")
    public PageResponse<OfferRow> offers(@RequestParam(required = false) String status,
            @RequestParam(required = false) Integer page, @RequestParam(required = false) Integer size) {
        return retention.list(status, page, size);
    }

    @Operation(summary = "Cancel a waiting offer (the code stops working)")
    @PostMapping("/offers/{id}/cancel")
    public OfferRow cancel(@PathVariable Long id) {
        return retention.cancel(id);
    }

    @Operation(summary = "Model Health: AI server status, model scorecards, the latest scoring run, offer results")
    @GetMapping("/models")
    public ModelHealth models() {
        return models.health();
    }
}
