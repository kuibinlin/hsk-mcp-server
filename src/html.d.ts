// An imported .html file is its text. Wrangler bundles it that way by default,
// and vitest.config.ts does the same for tests.
declare module "*.html" {
  const html: string;
  export default html;
}
