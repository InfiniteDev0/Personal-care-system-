package com.dewlane.api.repository.mongo;

import com.dewlane.api.model.document.ClickstreamEvent;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface ClickstreamRepository extends MongoRepository<ClickstreamEvent, String> {
}
