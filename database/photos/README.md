# Product photos

The shop draws an illustration for any product without a photo. To use real photos you have two ways:

- **One product at a time:** Admin → Products → open a product → **Photos** → *Add photos*. You can add up to 8,
  pick the cover (the first photo, shown on product cards) and remove any.
- **All at once:** put the files in `database/photos/inbox/`, named after each product's slug
  (`oat-milk-gentle-cleanser.jpg`, then `oat-milk-gentle-cleanser-2.jpg` for a second one), and run

  ```powershell
  pnpm photos:load --names   # the name every product expects
  pnpm photos:load           # load them
  ```

Photos are saved in `apps/api/uploads/products/`, which git ignores, and so is `inbox/`: they are never committed.
Use photos you own or are free to use, and list where they came from in `docs/brand.md`.
