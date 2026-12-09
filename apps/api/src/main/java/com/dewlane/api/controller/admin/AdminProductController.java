package com.dewlane.api.controller.admin;

import com.dewlane.api.dto.admin.InventoryRow;
import com.dewlane.api.dto.admin.ProductRequest;
import com.dewlane.api.dto.admin.StockUpdateRequest;
import com.dewlane.api.dto.catalog.ProductDetail;
import com.dewlane.api.dto.catalog.ProductSummary;
import com.dewlane.api.dto.common.PageResponse;
import com.dewlane.api.service.admin.AdminProductService;
import com.dewlane.api.service.admin.ProductPhotoService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@Tag(name = "Admin · Products & inventory")
@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminProductController {

    private final AdminProductService products;
    private final ProductPhotoService photos;

    @Operation(summary = "All products, any status (q searches name and SKU)")
    @GetMapping("/products")
    public PageResponse<ProductSummary> list(@RequestParam(required = false) String q, @RequestParam(required = false) String category,
            @RequestParam(required = false) String status, @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size) {
        return products.list(q, category, status, page, size);
    }

    @Operation(summary = "One product")
    @GetMapping("/products/{id}")
    public ProductDetail get(@PathVariable String id) {
        return products.get(id);
    }

    @Operation(summary = "Create a product (DRAFT unless a status is given)")
    @PostMapping("/products")
    @ResponseStatus(HttpStatus.CREATED)
    public ProductDetail create(@Valid @RequestBody ProductRequest req) {
        return products.create(req);
    }

    @Operation(summary = "Replace a product's details and sizes")
    @PutMapping("/products/{id}")
    public ProductDetail update(@PathVariable String id, @Valid @RequestBody ProductRequest req) {
        return products.update(id, req);
    }

    @Operation(summary = "Delete a product, its reviews and any bag/wishlist rows")
    @DeleteMapping("/products/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable String id) {
        products.delete(id);
    }

    @Operation(summary = "Add photos (multipart field \"files\"; JPG, PNG or WebP, up to 8 MB each, 8 per product)")
    @PostMapping(path = "/products/{id}/photos", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ProductDetail addPhotos(@PathVariable String id, @RequestPart("files") List<MultipartFile> files) {
        return photos.add(id, files);
    }

    @Operation(summary = "Remove one photo (url = its address, e.g. /photos/products/...)")
    @DeleteMapping("/products/{id}/photos")
    public ProductDetail removePhoto(@PathVariable String id, @RequestParam String url) {
        return photos.remove(id, url);
    }

    @Operation(summary = "Make a photo the cover (the one shown on product cards)")
    @PutMapping("/products/{id}/photos/cover")
    public ProductDetail coverPhoto(@PathVariable String id, @RequestParam String url) {
        return photos.makeCover(id, url);
    }

    @Operation(summary = "Set the stock of one size")
    @PutMapping("/products/{id}/variants/{sku}/stock")
    public ProductDetail stock(@PathVariable String id, @PathVariable String sku, @Valid @RequestBody StockUpdateRequest req) {
        return products.setStock(id, sku, req.stock());
    }

    @Operation(summary = "Stock of every size, lowest first (atOrBelow=10 for low stock)")
    @GetMapping("/inventory")
    public List<InventoryRow> inventory(@RequestParam(required = false) Integer atOrBelow, @RequestParam(required = false) String category) {
        return products.inventory(atOrBelow, category);
    }
}
