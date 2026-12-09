package com.dewlane.api.service.admin;

import com.dewlane.api.dto.admin.InventoryRow;
import com.dewlane.api.dto.admin.ProductRequest;
import com.dewlane.api.dto.admin.VariantRequest;
import com.dewlane.api.dto.catalog.ProductDetail;
import com.dewlane.api.dto.catalog.ProductSummary;
import com.dewlane.api.dto.common.PageResponse;
import com.dewlane.api.exception.ApiException;
import com.dewlane.api.model.document.Category;
import com.dewlane.api.model.document.Product;
import com.dewlane.api.repository.jpa.CartItemRepository;
import com.dewlane.api.repository.jpa.WishlistItemRepository;
import com.dewlane.api.repository.mongo.CategoryRepository;
import com.dewlane.api.repository.mongo.ProductRepository;
import com.dewlane.api.repository.mongo.ReviewRepository;
import com.dewlane.api.service.Ids;
import com.dewlane.api.service.Pricing;
import java.text.Normalizer;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;
import lombok.RequiredArgsConstructor;
import org.bson.types.ObjectId;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.stereotype.Service;

/** The admin's catalogue tools: add, edit, delete products, and manage stock per size. */
@Service
@RequiredArgsConstructor
public class AdminProductService {

    private static final Map<String, String> DEPT = Map.of("skincare", "SKN", "haircare", "HAR", "body-bath", "BDY",
            "fragrance", "FRG", "mens-grooming", "MEN");

    private final ProductRepository products;
    private final CategoryRepository categories;
    private final ReviewRepository reviews;
    private final CartItemRepository cart;
    private final WishlistItemRepository wishlist;
    private final MongoTemplate mongo;
    private final ProductPhotoService photos;

    public PageResponse<ProductSummary> list(String q, String category, String status, Integer page, Integer size) {
        List<Criteria> rules = new ArrayList<>();
        if (q != null && !q.isBlank()) {
            String safe = Pattern.quote(q.trim());
            rules.add(new Criteria().orOperator(Criteria.where("name").regex(safe, "i"), Criteria.where("variants.sku").regex(safe, "i")));
        }
        if (category != null && !category.isBlank()) rules.add(Criteria.where("category").is(category));
        if (status != null && !status.isBlank()) rules.add(Criteria.where("status").is(status));
        Query query = rules.isEmpty() ? new Query() : Query.query(new Criteria().andOperator(rules));
        long total = mongo.count(Query.of(query), Product.class);
        int p = page == null || page < 0 ? 0 : page;
        int s = size == null || size < 1 ? 20 : Math.min(size, 100);
        query.with(Sort.by(Sort.Order.asc("category"), Sort.Order.asc("name"))).with(PageRequest.of(p, s));
        return PageResponse.of(mongo.find(query, Product.class).stream().map(ProductSummary::from).toList(), p, s, total);
    }

    public ProductDetail get(String id) {
        return ProductDetail.from(require(id));
    }

    public ProductDetail create(ProductRequest req) {
        checkSubCategory(req.category(), req.subCategory());
        Product p = new Product();
        p.setId(new ObjectId().toHexString());
        p.setSlug(uniqueSlug(req.name(), null));
        p.setStatus(req.status() == null ? "DRAFT" : req.status());
        p.setCreatedAt(Instant.now());
        apply(p, req);
        return ProductDetail.from(products.save(p));
    }

    public ProductDetail update(String id, ProductRequest req) {
        checkSubCategory(req.category(), req.subCategory());
        Product p = require(id);
        if (!p.getName().equals(req.name().trim())) p.setSlug(uniqueSlug(req.name(), p.getId()));
        if (req.status() != null) p.setStatus(req.status());
        Set<String> before = new HashSet<>(p.getVariants().stream().map(Product.Variant::getSku).toList());
        apply(p, req);
        // Sizes that were removed can't stay in anyone's bag
        Set<String> after = new HashSet<>(p.getVariants().stream().map(Product.Variant::getSku).toList());
        before.stream().filter(sku -> !after.contains(sku)).forEach(sku -> cart.deleteByProductIdAndSku(p.getId(), sku));
        return ProductDetail.from(products.save(p));
    }

    /** Deletes the product plus its reviews, bag rows, wishlist rows and photo files. Past receipts keep their snapshot. */
    public void delete(String id) {
        Product p = require(id);
        reviews.deleteByProduct(new ObjectId(p.getId()));
        cart.deleteByProductId(p.getId());
        wishlist.deleteByProductId(p.getId());
        products.delete(p);
        photos.deleteAll(p);
    }

    public ProductDetail setStock(String id, String sku, int stock) {
        Product p = require(id);
        if (p.variant(sku) == null) throw ApiException.notFound("No size " + sku + " on this product");
        mongo.updateFirst(Query.query(Criteria.where("_id").is(new ObjectId(p.getId())).and("variants.sku").is(sku)),
                new Update().set("variants.$.stock", stock).set("updatedAt", Instant.now()), Product.class);
        return ProductDetail.from(require(id));
    }

    /** Every size's stock, lowest first. atOrBelow=10 shows only the low ones. */
    public List<InventoryRow> inventory(Integer atOrBelow, String category) {
        Query q = category == null || category.isBlank() ? new Query() : Query.query(Criteria.where("category").is(category));
        List<InventoryRow> rows = new ArrayList<>();
        for (Product p : mongo.find(q, Product.class)) {
            for (Product.Variant v : p.getVariants()) {
                int stock = v.getStock() == null ? 0 : v.getStock();
                if (atOrBelow != null && stock > atOrBelow) continue;
                rows.add(new InventoryRow(p.getId(), p.getName(), p.getSlug(), p.getCategory(), p.getStatus(), v.getSku(),
                        v.getLabel(), v.getPrice(), stock, InventoryRow.levelFor(stock)));
            }
        }
        rows.sort(Comparator.comparingInt(InventoryRow::stock).thenComparing(InventoryRow::productName));
        return rows;
    }

    // ---- helpers ------------------------------------------------------------------------

    private Product require(String id) {
        return products.findById(Ids.productId(id)).orElseThrow(() -> ApiException.notFound("Product not found"));
    }

    private void apply(Product p, ProductRequest req) {
        p.setName(req.name().trim());
        p.setTagline(trimOrNull(req.tagline()));
        p.setDescription(req.description() == null ? "" : req.description().trim());
        p.setCategory(req.category());
        p.setSubCategory(req.subCategory());
        p.setDiscountPercent(req.discountPercent() == null ? 0 : req.discountPercent());
        p.setIsNew(Boolean.TRUE.equals(req.isNew()));
        p.setIsBestSeller(Boolean.TRUE.equals(req.isBestSeller()));
        p.setSkinTypes(copy(req.skinTypes()));
        p.setHairTypes(copy(req.hairTypes()));
        p.setConcerns(copy(req.concerns()).stream().map(c -> c.trim().toLowerCase(Locale.ROOT)).toList());
        p.setKeyIngredients(copy(req.keyIngredients()));
        p.setFlags(copy(req.flags()));
        p.setHowToUse(req.howToUse() == null ? "" : req.howToUse().trim());
        p.setTags(copy(req.tags()));
        p.setAttributes(req.attributes() == null ? new LinkedHashMap<>() : new LinkedHashMap<>(req.attributes()));
        p.setVariants(variants(p, req.variants()));
        p.syncBasePrice();
        p.setUpdatedAt(Instant.now());
    }

    /** Builds the size list: existing SKUs are kept, new sizes get a fresh SKU, exactly one is the default. */
    private List<Product.Variant> variants(Product p, List<VariantRequest> reqs) {
        List<Product.Variant> out = new ArrayList<>();
        Set<String> seen = new HashSet<>();
        String code = p.getId().substring(18).toUpperCase(Locale.ROOT); // last 6 hex characters of the id
        boolean anyDefault = reqs.stream().anyMatch(r -> Boolean.TRUE.equals(r.isDefault()));
        for (int i = 0; i < reqs.size(); i++) {
            VariantRequest r = reqs.get(i);
            String sku = r.sku() != null && !r.sku().isBlank() ? r.sku()
                    : "DW-" + DEPT.get(p.getCategory()) + "-" + code + "-" + r.size() + r.unit().toUpperCase(Locale.ROOT);
            if (!seen.add(sku)) throw ApiException.badRequest("Two sizes share the SKU " + sku);
            Product.Variant v = new Product.Variant();
            v.setSku(sku);
            v.setSize(r.size());
            v.setUnit(r.unit());
            v.setLabel(r.size() + " " + r.unit());
            v.setPrice(Pricing.money(r.price()));
            v.setStock(r.stock());
            v.setIsDefault(anyDefault ? Boolean.TRUE.equals(r.isDefault()) && out.stream().noneMatch(Product.Variant::getIsDefault) : i == 0);
            out.add(v);
        }
        return out;
    }

    private void checkSubCategory(String category, String sub) {
        Category c = categories.findBySlug(category).orElseThrow(() -> ApiException.badRequest("Unknown category " + category));
        if (c.getSubCategories().stream().noneMatch(s -> s.getSlug().equals(sub))) {
            throw ApiException.badRequest(sub + " is not a sub-category of " + c.getName());
        }
    }

    private String uniqueSlug(String name, String ownId) {
        String base = Normalizer.normalize(name, Normalizer.Form.NFD).replaceAll("\\p{M}", "").toLowerCase(Locale.ROOT)
                .replace("&", "and").replaceAll("'", "").replaceAll("[^a-z0-9]+", "-").replaceAll("(^-|-$)", "");
        if (base.isBlank()) base = "product";
        String slug = base;
        for (int n = 2; ; n++) {
            var existing = products.findBySlug(slug);
            if (existing.isEmpty() || existing.get().getId().equals(ownId)) return slug;
            slug = base + "-" + n;
        }
    }

    private static List<String> copy(List<String> in) {
        return in == null ? new ArrayList<>() : new ArrayList<>(in.stream().filter(s -> s != null && !s.isBlank()).map(String::trim).toList());
    }

    private static String trimOrNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}
