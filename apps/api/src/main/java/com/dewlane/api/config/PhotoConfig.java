package com.dewlane.api.config;

import java.nio.file.Path;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/** Serves the product photos saved by ProductPhotoService: /photos/products/x.jpg -> <app.photos.dir>/products/x.jpg. */
@Configuration
public class PhotoConfig implements WebMvcConfigurer {

    private final Path folder;

    public PhotoConfig(@Value("${app.photos.dir:uploads}") String dir) {
        this.folder = Path.of(dir).toAbsolutePath().normalize();
    }

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        registry.addResourceHandler("/photos/**")
                .addResourceLocations(folder.toUri().toString())
                .setCachePeriod(60 * 60 * 24);                       // a day: a photo's file name never changes
    }
}
