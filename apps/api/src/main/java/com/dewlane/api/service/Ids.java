package com.dewlane.api.service;

import com.dewlane.api.exception.ApiException;
import java.util.regex.Pattern;

/** MongoDB ids are 24 hex characters. Checking first gives a clean 404 instead of a crash. */
public final class Ids {

    private static final Pattern OBJECT_ID = Pattern.compile("^[0-9a-f]{24}$");

    private Ids() {
    }

    public static String productId(String id) {
        if (id == null || !OBJECT_ID.matcher(id).matches()) {
            throw ApiException.notFound("Product not found");
        }
        return id;
    }
}
