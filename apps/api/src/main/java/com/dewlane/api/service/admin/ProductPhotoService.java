package com.dewlane.api.service.admin;

import com.dewlane.api.dto.catalog.ProductDetail;
import com.dewlane.api.exception.ApiException;
import com.dewlane.api.model.document.Product;
import com.dewlane.api.repository.mongo.ProductRepository;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

/**
 * Product photos. Files are saved on disk under app.photos.dir (apps/api/uploads, git-ignored) and the
 * product keeps their addresses in `images`, cover first. The site shows them at /photos/products/...
 * (PhotoConfig serves the folder; the Next.js site passes /photos through, so it's one address).
 *
 * Only real JPG, PNG or WebP files are kept: the first bytes are checked, not just the name.
 */
@Slf4j
@Service
public class ProductPhotoService {

    public static final String URL_PREFIX = "/photos/products/";
    static final int MAX_PHOTOS = 8;
    static final long MAX_BYTES = 8L * 1024 * 1024;

    private final ProductRepository products;
    private final Path folder;

    public ProductPhotoService(ProductRepository products, @Value("${app.photos.dir:uploads}") String dir) {
        this.products = products;
        this.folder = Path.of(dir).toAbsolutePath().normalize().resolve("products");
    }

    public ProductDetail add(String productId, List<MultipartFile> files) {
        Product p = require(productId);
        List<MultipartFile> real = files == null ? List.of() : files.stream().filter(f -> f != null && !f.isEmpty()).toList();
        if (real.isEmpty()) throw ApiException.badRequest("Choose at least one photo");
        if (p.getImages().size() + real.size() > MAX_PHOTOS) {
            throw ApiException.badRequest("A product can have at most " + MAX_PHOTOS + " photos (it has " + p.getImages().size() + ")");
        }
        List<String> saved = new ArrayList<>();
        try {
            Files.createDirectories(folder);
            for (MultipartFile f : real) saved.add(save(p.getId(), f));
        } catch (IOException e) {
            saved.forEach(this::deleteFile);
            throw new IllegalStateException("Couldn't save the photo", e);
        } catch (ApiException e) {
            saved.forEach(this::deleteFile);            // all or nothing
            throw e;
        }
        p.getImages().addAll(saved);
        return touchAndSave(p);
    }

    public ProductDetail remove(String productId, String url) {
        Product p = require(productId);
        if (!p.getImages().remove(url)) throw ApiException.notFound("That photo isn't on this product");
        deleteFile(url);
        return touchAndSave(p);
    }

    /** Moves a photo to the front: the first photo is the one the shop shows on cards. */
    public ProductDetail makeCover(String productId, String url) {
        Product p = require(productId);
        if (!p.getImages().remove(url)) throw ApiException.notFound("That photo isn't on this product");
        p.getImages().add(0, url);
        return touchAndSave(p);
    }

    /** When a product is deleted its photo files go too. */
    public void deleteAll(Product p) {
        p.getImages().forEach(this::deleteFile);
    }

    private String save(String productId, MultipartFile f) throws IOException {
        if (f.getSize() > MAX_BYTES) throw ApiException.badRequest(f.getOriginalFilename() + " is over 8 MB");
        byte[] head;
        try (InputStream in = f.getInputStream()) {
            head = in.readNBytes(12);
        }
        String ext = kind(head);
        if (ext == null) throw ApiException.badRequest(f.getOriginalFilename() + " isn't a JPG, PNG or WebP photo");
        String name = productId + "-" + UUID.randomUUID().toString().substring(0, 8) + ext;
        try (InputStream in = f.getInputStream()) {
            Files.copy(in, folder.resolve(name), StandardCopyOption.REPLACE_EXISTING);
        }
        return URL_PREFIX + name;
    }

    /** The file type from its first bytes (a renamed .exe stays out). */
    static String kind(byte[] b) {
        if (b.length >= 3 && (b[0] & 0xFF) == 0xFF && (b[1] & 0xFF) == 0xD8 && (b[2] & 0xFF) == 0xFF) return ".jpg";
        if (b.length >= 8 && (b[0] & 0xFF) == 0x89 && b[1] == 'P' && b[2] == 'N' && b[3] == 'G') return ".png";
        if (b.length >= 12 && b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[3] == 'F' && b[8] == 'W' && b[9] == 'E' && b[10] == 'B' && b[11] == 'P') return ".webp";
        return null;
    }

    private void deleteFile(String url) {
        if (url == null || !url.startsWith(URL_PREFIX)) return;           // only our own files, never a path from outside
        Path file = folder.resolve(url.substring(URL_PREFIX.length())).normalize();
        if (!file.startsWith(folder)) return;
        try {
            Files.deleteIfExists(file);
        } catch (IOException e) {
            log.warn("Couldn't delete photo {}: {}", file, e.getMessage());
        }
    }

    private Product require(String id) {
        return products.findById(id).orElseThrow(() -> ApiException.notFound("Product not found"));
    }

    private ProductDetail touchAndSave(Product p) {
        p.setUpdatedAt(Instant.now());
        return ProductDetail.from(products.save(p));
    }
}
