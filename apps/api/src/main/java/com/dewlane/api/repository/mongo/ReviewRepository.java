package com.dewlane.api.repository.mongo;

import com.dewlane.api.model.document.Review;
import java.util.List;
import org.bson.types.ObjectId;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.data.mongodb.repository.Query;

/** productId is stored as an ObjectId, so the queries pass one (a plain string would match nothing). */
public interface ReviewRepository extends MongoRepository<Review, String> {

    @Query(value = "{ 'productId': ?0 }", sort = "{ 'createdAt': -1 }")
    List<Review> findByProduct(ObjectId productId);

    @Query(value = "{ 'productId': ?0, 'userId': ?1 }", exists = true)
    boolean existsByProductAndUser(ObjectId productId, Long userId);

    @Query(value = "{ 'productId': ?0 }", delete = true)
    long deleteByProduct(ObjectId productId);
}
