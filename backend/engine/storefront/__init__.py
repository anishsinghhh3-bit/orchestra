"""Customer-facing apparel projects and their exported storefront."""
import html
import json
import re
from pathlib import Path

from models.schemas import (CompetitorInsight, DatabaseTableSpec, Department, FeatureItem,
                            GeneratedFile, PageRouteSpec, ProductSpecification, RolePermissionSpec, UserJourney)

ROOT = Path(__file__).parent
APPAREL = r"\b(?:clothes|clothing|apparel|fashion|streetwear|menswear|womenswear|garments?|jackets?|t-shirts?|hoodies?)\b"
SHOP = r"\b(?:e[\s-]*commerce|online shop|online store|shop|store|boutique|storefront|cart|checkout|sell(?:ing)?)\b"


def is_clothing_shop(prompt):
    if not re.search(APPAREL, prompt, re.I) or not re.search(SHOP, prompt, re.I):
        return False
    operations = re.search(r"\b(?:manage|track|monitor|management|tracking|dashboard|fulfillment|stock control)\b", prompt, re.I)
    customer = re.search(r"\b(?:e[\s-]*commerce|checkout|cart|storefront|shoppers?|buy|purchase)\b", prompt, re.I)
    return bool(customer or not operations)


def requested_name(prompt):
    """Read explicit naming clauses first, then a brand directly before an apparel noun."""
    quoted = re.search(r"""(?:named?|called|brand(?: name)?(?: is)?|titled)\s*[:=]?\s*["“'‘]([^"”'’\n]{1,100})["”'’]""", prompt, re.I)
    if quoted:
        return quoted[1].strip()
    clause = re.search(r"\b(?:named?|called|titled|brand name)\s*(?:is\s+|it\s+)?[:=]?\s+([\w][\w &'’-]{0,100})", prompt, re.I)
    if clause:
        name = re.split(r"\s+(?:with|for|that|which|where|selling|featuring|and (?:it|make|add|include|sell|has|want|should|allow))\b", clause[1], flags=re.I)[0].strip(" -")
    else:
        if not is_clothing_shop(prompt):
            return None
        preceding = re.search(r"([\w &'’-]{1,100})\s+(?:clothing|apparel|fashion|streetwear)\b", prompt, re.I)
        if not preceding:
            return None
        name = re.split(r"\b(?:create|build|design|want|need|make|for|a|an|the|my|our|me|online|selling|sell|of)\b", preceding[1], flags=re.I)[-1].strip(" -")
        if not name or re.search(r"\b(?:store|brand|ecommerce|commerce|shop|website|application|small|large|stylish|modern|minimal|premium|affordable|vintage|new|local|custom|quality|sustainable|casual|selling)\b", name, re.I):
            return None
    return (name.title() if name.islower() else name) or None


def profile(brand):
    return dict(domain_type="clothing_storefront", title=brand, tagline=f"{brand} is a clothing storefront where shoppers browse pieces, choose their size and place an order.",
                users=["Shoppers comparing garments and choosing a size", "Returning customers reviewing their bag before ordering"],
                problems=["Fit and price need to be clear before adding a garment.", "Losing a bag on refresh interrupts checkout."],
                competitors=[CompetitorInsight(name="Fashion boutiques", category="Shopping experience", strengths=["Curated collections and clear product photography"], weaknesses=["Sizing guidance can vary between pieces"])],
                necessary_features=["Browse a photographed clothing collection with prices", "Select sizes and add garments to a shopping bag", "Adjust quantities and review the total", "Place an order and receive a confirmation"],
                expectations=["Size selection on each piece", "Mobile-friendly bag and checkout"],
                opportunities=["Add a size guide for each collection", "Connect the merchant's fulfilment process"],
                tables=[DatabaseTableSpec(table_name="shop_orders",purpose="Store accepted pay-on-delivery orders.",columns=["id uuid pk","items jsonb","total_cents integer","delivery jsonb"],rls_policy="Server-only order writes; no public reads.")],
                nav_items=[{"id":"collection","label":"Collection"},{"id":"bag","label":"Shopping bag"}],
                kpis=[],records_title="Collection",records=[],secondary_title="Order confirmation",secondary_items=[],quick_action="Add to bag")


def specification(research, p):
    steps = ["Browse the collection", "Choose a garment and size", "Review quantities and total", "Submit checkout and see the order reference"]
    criteria = ["Product name, photo and price appear together.", "Each size becomes a separate bag item.", "Changes update the total and survive a refresh in the export.", "Confirmation appears only after checkout succeeds."]
    return ProductSpecification(
        core_features=[FeatureItem(id=f"SHOP-{i}",name=name,description=name,priority="core",acceptance_criteria=[check]) for i,(name,check) in enumerate(zip(p["necessary_features"],criteria),1)],
        secondary_features=[],user_journeys=[UserJourney(name="Buy a garment",actor="Shopper",steps=steps)],
        page_structure=[PageRouteSpec(route="/",title=research.product_title,purpose="Shop the collection and check out.",key_components=["Product cards","Size selectors","Shopping bag","Checkout","Order confirmation"])],
        navigation_model="Collection and shopping bag with inline checkout.",architecture_summary="Next.js storefront with browser cart storage and optional server-side pay-on-delivery order capture in the merchant's Supabase project.",
        database_requirements=p["tables"], roles_permissions=[RolePermissionSpec(role="Shopper",capabilities=["Place a new order"],restrictions=["Cannot list customer orders"])],
        edge_cases=["Empty shopping bag", "Unavailable size or invalid quantity", "Duplicate checkout submission", "Order service unavailable"])


def sample_catalog():
    return json.loads((ROOT / "catalog.json").read_text(encoding="utf8"))


def storefront_catalog(products):
    samples = sample_catalog()
    if products is None:
        return samples
    edits = {product.id: product.model_dump() for product in products}
    return [{**sample, **edits.get(sample["id"], {})} for sample in samples]


def document(brand, tokens, preview, catalog):
    template = (ROOT / "shop.html").read_text(encoding="utf8")
    fields = {"BRAND":html.escape(brand),"CATALOG":json.dumps(catalog).replace("<",r"\u003c"),
              "PREVIEW":"true" if preview else "false"}
    for key, fallback in [("background","#fff"),("foreground","#171717"),("radius","6px")]:
        value=tokens.get(key,"")
        fields[key.upper()] = value if re.fullmatch(r"#[\da-fA-F]{6}|\d{1,2}px",value) else fallback
    return re.sub(r"@@(\w+)@@",lambda m:fields[m[1]],template)


def export_files(files, preview):
    keep = {"package.json","tsconfig.json","src/app/layout.tsx","src/app/globals.css","postcss.config.mjs","playwright.config.ts"}
    out = [f for f in files if f.path in keep]
    def add(path, content, language, dept):
        out.append(GeneratedFile(path=path,content=content,language=language,department=dept))
    catalog = storefront_catalog(preview.storefront_products)
    add("public/shop.html", document(preview.app_name, preview.design_tokens, False, catalog), "html", Department.FRONTEND)
    add("src/catalog.json", json.dumps(catalog, indent=2), "json", Department.FRONTEND)
    add("src/app/page.tsx",'import { redirect } from "next/navigation";\nexport default function Home(){ redirect("/shop.html"); }\n',"tsx",Department.FRONTEND)
    for src,dest,lang,dept in [
        ("orders.ts","src/app/api/orders/route.ts","typescript",Department.BACKEND),
        ("schema.sql","supabase/migrations/001_shop_orders.sql","sql",Department.SECURITY),
        ("shop.spec.ts","tests/e2e.spec.ts","typescript",Department.QA),
        ("shop.test.ts","tests/app.test.ts","typescript",Department.QA),
        ("README.md","README.md","markdown",Department.RELEASE)]:
        add(dest,(ROOT/src).read_text(encoding="utf8"),lang,dept)
    return out
