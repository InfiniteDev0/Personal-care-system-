package com.dewlane.api.model.document;

import java.util.ArrayList;
import java.util.List;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

/** A department (skincare, haircare...) with its sub-categories, in menu order. */
@Document("categories")
@Getter
@Setter
@NoArgsConstructor
public class Category {

    @Id
    private String id;

    private String slug;
    private String name;
    private String description;
    private String image;
    private String accent;
    private Integer displayOrder;
    private List<SubCategory> subCategories = new ArrayList<>();

    /** e.g. { slug: "serums", name: "Serums" } */
    @Getter
    @Setter
    @NoArgsConstructor
    public static class SubCategory {
        private String slug;
        private String name;
    }
}
