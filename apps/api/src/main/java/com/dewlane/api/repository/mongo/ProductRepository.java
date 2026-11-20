package com.dewlane.api.repository.mongo;

import com.dewlane.api.model.document.Product;
import java.util.Optional;
import org.springframework.data.mongodb.repository.MongoRepository;

/** Simple product lookups. Filtered browsing uses MongoTemplate in CatalogService. */
public interface ProductRepository extends MongoRepository<Product, String> {

    Optional<Product> findBySlug(String slug);

    boolean existsBySlug(String slug);
}
