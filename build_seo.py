#!/usr/bin/env python3
"""Search, answer-engine and AI-search layer for the Snapsup site.

Run from the project folder:  python3 build_seo.py
Safe to re-run. It reads netlify/functions/seed.json and
  - refreshes the <head> tags, structured data, FAQ and sector links in site/index.html
  - writes one landing page per sector, plus sitemap.xml, robots.txt and llms.txt

BASE is the public address. Change it here when the real domain is connected,
then run this again and redeploy.
"""
import json, re, html, subprocess, datetime, pathlib

BASE = 'https://snapsup-apparel.netlify.app/'
ROOT = pathlib.Path(__file__).parent
SITE = ROOT / 'site'
seed = json.loads((ROOT / 'netlify/functions/seed.json').read_text())
site = seed['content']['site']
contact = site['contact']
TODAY = datetime.date.today().isoformat()
e = html.escape

def rows(key):
    return [v for _, v in sorted(seed[key].items(), key=lambda kv: kv[1].get('order', 0)) if not v.get('hidden')]

uniforms, linen, sectors = rows('uniforms'), rows('linen'), rows('sectors')
RANGES = {'bed': 'Bed linen', 'bath': 'Bath linen', 'banquet': 'Banquet linen', 'hospital': 'Hospital linen'}
TEL = '+' + re.sub(r'\D', '', contact['phone1'])
EMIRATES = 'Abu Dhabi, Dubai, Sharjah, Ajman, Umm Al Quwain, Ras Al Khaimah and Fujairah'

# Hand-written copy per sector. Facts come from the company profile only.
PAGES = {
    'Hotels and resorts': dict(
        slug='hotel-uniforms-linen-uae', h1='Hotel uniforms and linen supplier in the UAE',
        title='Hotel Uniforms & Linen Supplier in the UAE | Snapsup Apparel',
        desc='Hotel staff uniforms and hotel linen from one UAE supplier: front office shirts, chef jackets, bed sheets, 650 GSM towels and bath robes, made to your specification.',
        intro='Snapsup Apparel supplies hotels and resorts across the UAE with both staff uniforms and room linen. The same team that dresses your front office, kitchen, housekeeping and security also fits out your beds, bathrooms, pool and banquet hall, so one order covers the property.',
        uniforms=['Corporate shirts', 'Trousers', 'Hospitality and restaurant', 'Chef jackets', 'Polo and T-shirts', 'Security'], ranges=['bed', 'bath', 'banquet'],
        more=[],
        faq_more=[],
        faq=[('What GSM are your hotel towels?', 'Bath and hand towels are 650 GSM combed or ring spun cotton, face towels are 550 GSM, pool towels are 500 to 550 GSM and bath mats are 950 to 1100 GSM.'),
             ('Can one order cover hotel uniforms and hotel linen?', 'Yes. Snapsup supplies staff uniforms and bed, bath and banquet linen together, quoted as one order and delivered anywhere in the UAE.')]),
    'Restaurants and banqueting': dict(
        slug='restaurant-uniforms-banquet-linen-uae', h1='Restaurant uniforms and banquet linen in the UAE',
        title='Restaurant Uniforms, Chef Jackets & Banquet Linen UAE | Snapsup Apparel',
        desc='Chef jackets, service uniforms, napkins, table cloths and chair covers for restaurants, caterers and banquet halls across the UAE. Made to your sizes and colours.',
        intro='Snapsup Apparel supplies restaurants, caterers and banqueting teams across the UAE. We make chef jackets and service uniforms for the team, and napkins, table cloths, slip cloths and chair covers for the tables, to your sizes and colours.',
        uniforms=['Chef jackets', 'Hospitality and restaurant', 'Corporate shirts', 'Trousers', 'Polo and T-shirts', 'Jeans'], ranges=['banquet'],
        more=[('Kitchen', 'Chef jackets in a 210 GSM poly cotton or cotton poly blend, half or full sleeve, with or without piping, in sizes S to 6XL so the whole brigade is covered from one order.'), ('Front of house', 'Service uniforms, shirts and trousers made to your brand colours and roles, with polo and T-shirts in 170 GSM cotton and five pocket jeans for casual concepts.'), ('Tables and banquet hall', 'Cotton napkins, cotton or stain resistant polyester table cloths, slip cloths to match and stretch chair covers, so the room and the team arrive as one set.')],
        faq_more=[('Do you supply chair covers for banquet halls?', 'Yes. Chair covers are stretch lycra spandex at 200 to 220 GSM with four reinforced elasticated foot pockets, custom made to your chairs.'), ('How should banquet napkins be washed?', 'Cotton napkins can be machine washed at 60°C, tumble dried on medium and ironed hot.'), ('Can you supply uniforms for caterers and cloud kitchens?', 'Yes. Chef jackets, polo and T-shirts and service uniforms are made to your sizes and colours for restaurants, caterers and banqueting teams anywhere in the UAE.')],
        faq=[('What sizes do your chef jackets come in?', 'Chef jackets are 210 GSM in a 65/35 poly cotton or 60/40 cotton poly blend, in sizes S to 6XL, half or full sleeve, with or without piping.'),
             ('What table linen do you supply?', 'Cotton napkins in 50×50 or 55×55 cm, table cloths in 100% cotton or stain resistant spun polyester at 200 to 240 GSM, slip cloths to match, and stretch chair covers with reinforced foot pockets.')]),
    'Hospitals and clinics': dict(
        slug='hospital-uniforms-linen-uae', h1='Hospital uniforms and linen supplier in the UAE',
        title='Scrub Suits, Lab Coats & Hospital Linen UAE | Snapsup Apparel',
        desc='Scrub suits in 12 colours, lab coats and hospital linen for hospitals and clinics across the UAE: thermal blankets, flat sheets and waterproof protectors.',
        intro='Snapsup Apparel supplies hospitals and clinics across the UAE with scrub suits, lab coats and uniforms for admin, reception and security teams, together with ward linen built for heavy industrial laundering.',
        uniforms=['Scrub suits', 'Lab coats', 'Corporate shirts', 'Trousers', 'Security'], ranges=['hospital'],
        more=[('Clinical teams', 'Scrub suits in 65/35 poly cotton at 165 GSM, in 12 colours and sizes S to 6XL, so departments can be told apart by colour.'), ('Doctors and laboratories', "White lab coats in men's and women's styles, in 100% polyester at 180 GSM or 65/35 poly cotton at 165 GSM, sizes S to 6XL."), ('Wards and patient rooms', 'Cotton cellular thermal blankets, poly cotton flat and top sheets at thread counts from 180 to 300, and waterproof pillow and mattress protectors.'), ('Front desk and security', 'Shirts and trousers for admin and reception, and double pocket security shirts in sizes 36 to 46.')],
        faq_more=[('How many colours do scrub suits come in?', 'Scrub suits are available in 12 colours, in sizes S to 6XL.'), ('What are hospital thermal blankets made of?', 'They are 100% cotton in a cellular weave for insulation and breathability, with bound edges, in a choice of colours. They can be machine washed and tumble dried.'), ('What size are hospital flat sheets?', 'The single size is 178×274 cm (70×109 in). Other sizes are custom made, and colours are available on request.')],
        faq=[('What fabric are your scrub suits?', 'Scrub suits are 65/35 poly cotton at 165 GSM in 12 colours, sizes S to 6XL. Lab coats are 65/35 poly cotton at 165 GSM or 100% polyester at 180 GSM, in men\'s and women\'s cuts.'),
             ('Is your hospital linen suitable for industrial laundry?', 'Yes. Flat and top sheets are 50/50 poly cotton percale at thread counts from 180 to 300, made for heavy industrial laundry. Protectors have a waterproof PU under layer.')]),
    'Corporate offices': dict(
        slug='corporate-uniforms-uae', h1='Corporate uniform supplier in the UAE',
        title='Corporate Uniforms & Staff Shirts Supplier in the UAE | Snapsup Apparel',
        desc='Corporate shirts, formal trousers and polo shirts for office, retail and field teams across the UAE. Oxford and plain weave, made to your sizes and colours.',
        intro='Snapsup Apparel supplies corporate uniforms to offices, retail and field teams across the UAE: Oxford and plain weave shirts, formal trousers and polo shirts, made to your sizes and colours.',
        uniforms=['Corporate shirts', 'Trousers', 'Polo and T-shirts'], ranges=[],
        more=[('Office and front desk', 'Oxford shirts at 140 GSM in white or sky blue, and plain weave shirts at 115 or 130 GSM in white, sky blue, light grey or black. Full or half sleeve, sizes 36 to 46.'), ('Trousers', 'Formal trousers to pair with your shirts, in navy, black, white or your own colour, made to your sizing.'), ('Retail, events and field teams', 'Jersey polo shirts and round neck T-shirts in 100% cotton at 170 GSM, sizes S to XXL, in five colours.'), ('Your brand', 'Uniforms are made to represent your brand. We agree fabric, weight, colour, style and sizing with you before production starts.')],
        faq_more=[('What is the difference between your Oxford and plain weave shirts?', 'Oxford shirts are 140 GSM and come in white or sky blue. Plain weave shirts are lighter, at 115 or 130 GSM, and come in white, sky blue, light grey or black. Both are a 65/35 poly cotton blend.'), ('What sizes do corporate shirts come in?', 'Shirts are made in sizes 36 to 46, in full or half sleeve.'), ('Do you supply polo shirts for staff events?', 'Yes. Polo and round neck T-shirts are 100% cotton jersey at 170 GSM, in sizes S to XXL and five colours.'), ('Can we order shirts and trousers together?', 'Yes. Shirts, trousers and polo shirts can be quoted as one order and delivered together anywhere in the UAE.')],
        faq=[('What corporate shirt fabrics do you offer?', 'Oxford and plain weave shirts in a 65/35 poly cotton blend at 115, 130 or 140 GSM, in sizes 36 to 46, full or half sleeve, in white, sky blue, light grey or black.')]),
    'Schools': dict(
        slug='school-uniforms-uae', h1='School uniform and sports kit supplier in the UAE',
        title='School Uniforms & Sports Kits Supplier in the UAE | Snapsup Apparel',
        desc='School and institutional uniforms, sports and team kits and PE polo shirts for schools across the UAE, made to your crest, colours and age groups.',
        intro='Snapsup Apparel supplies schools and institutions across the UAE with uniforms, sports and team kits and PE wear, made to your crest, colours and age groups, plus uniforms for security and support staff.',
        uniforms=['School and institutional', 'Sports and team kits', 'Polo and T-shirts', 'Security'], ranges=[],
        more=[('School uniforms', 'School and institutional uniforms made to your crest, colours and age groups, designed to build unity and a sense of belonging among students.'), ('Sports and team kits', 'Custom kits for school teams and clubs, built for comfort and performance on the field, in your team colours with names and numbers.'), ('PE and house wear', 'Polo and round neck T-shirts in 100% cotton jersey at 170 GSM, sizes S to XXL.'), ('Support staff', 'Uniforms for security and support staff, including double pocket security shirts in sizes 36 to 46.'), ('Boarding houses and clinics', 'Bed linen, protectors and towels for boarding houses and school clinics, from the same supplier.')],
        faq_more=[('Do you make sports kits with names and numbers?', 'Yes. Sports and team kits are made to your team colours, with names and numbers.'), ('Can you cover every age group in one order?', 'Yes. School uniforms are made to your age groups. Send the list of sizes and quantities and we confirm the details with your quote.'), ('Do you supply PE T-shirts?', 'Yes. Polo and round neck T-shirts are 100% cotton jersey at 170 GSM, in sizes S to XXL.'), ('Do you supply uniforms for school security and support staff?', 'Yes. Security shirts and support staff uniforms can be added to the same order as the student uniforms.')],
        faq=[('Can school uniforms be made in our colours and crest?', 'Yes. School and institutional uniforms and team kits are made to your crest, colours and age groups. Send your requirement and we confirm the details with your quote.')]),
    'Industrial and facilities': dict(
        slug='workwear-coveralls-uae', h1='Workwear and coverall supplier in the UAE',
        title='Coveralls, Workwear & Security Uniforms UAE | Snapsup Apparel',
        desc='Coveralls, protective workwear, work trousers and security uniforms for industrial and facilities teams across the UAE, made to your site colours and sizing.',
        intro='Snapsup Apparel supplies industrial and facilities management teams across the UAE with coveralls, protective workwear, polo shirts, work trousers and security uniforms, made to your site colours and sizing.',
        uniforms=['Coveralls and workwear', 'Security', 'Polo and T-shirts', 'Jeans', 'Trousers'], ranges=[],
        more=[('Coveralls and boiler suits', 'Durable, protective coveralls and workwear for industrial and facilities teams, made to your site colours and sizing.'), ('Security teams', 'Double pocket shirts with flaps in 65/35 poly cotton at 115 or 130 GSM, sizes 36 to 46, in white, sky blue or light grey.'), ('Work trousers and jeans', 'Trousers made to your colours and sizing, and five pocket jeans in 100% cotton denim, sizes 28 to 42, in black, dark indigo or light indigo.'), ('Polo and T-shirts', '100% cotton jersey at 170 GSM, sizes S to XXL, in five colours, for site, cleaning and maintenance teams.'), ('Staff accommodation', 'Poly cotton sheets built for heavy laundry, with pillows, protectors and towels, if you also run accommodation for your workforce.')],
        faq_more=[('What colours do security shirts come in?', 'Security shirts come in white, sky blue or light grey, in sizes 36 to 46, with double flap pockets.'), ('Do you supply jeans for site teams?', 'Yes. Five pocket jeans in 100% cotton denim, sizes 28 to 42, in black, dark indigo or light indigo.'), ('Can you supply facilities management companies with several sites?', "Yes. Orders are made to each site's colours and sizing, and we arrange shipment to wherever it is needed in the UAE."), ('Do you supply linen for labour accommodation?', 'Yes. Poly cotton sheets made for heavy industrial laundry, pillows, protectors and towels can be added to a uniform order.')],
        faq=[('Can coveralls be made in our company colours?', 'Yes. Coveralls and workwear are made to your site colours and sizing. Send your requirement and we confirm fabric and details with your quote.')]),
}

FAQ = [
    ('What does Snapsup Apparel supply?', 'Snapsup Apparel Trading LLC supplies custom uniforms and hotel, hospital and banquet linen to businesses. Uniforms cover corporate shirts, trousers, hospitality and restaurant uniforms, chef jackets, scrub suits, lab coats, security shirts, coveralls, polo and T-shirts, jeans, school uniforms and sports kits. Linen covers bed sheets, duvet covers, pillows, pillow covers, duvets, protectors, latex pillows and mattresses, towels, bath mats, bath robes, napkins, table cloths, slip cloths, chair covers and hospital sheets and blankets.'),
    ('Where does Snapsup Apparel deliver?', f"Our office is in {contact['address']}. We supply and deliver all over the UAE: {EMIRATES}. Tell us where the shipment is needed and we arrange it."),
    ('Can uniforms be customised?', 'Yes. Every order is made to your sizes, colours and fabric specification. We agree fabric, weight, colour, style and sizing with you before production.'),
    ('Can I order uniforms and linen from the same supplier?', 'Yes. Snapsup supplies both, so one order can cover your staff and your rooms, with one delivery and one team to call.'),
    ('What towel weights do you offer for hotels?', 'Bath and hand towels at 650 GSM, face towels at 550 GSM, pool towels at 500 to 550 GSM and bath mats at 950 to 1100 GSM, in combed or ring spun cotton.'),
    ('Is there a minimum order quantity?', 'It depends on the item and fabric. Tell us your quantity and we confirm the minimum and the lead time with your quote.'),
    ('Can I see samples before placing an order?', 'Yes, ask for fabric swatches or a sample piece when you enquire and we confirm what we can send.'),
    ('How do I get a quote?', f"Add the items you need to the enquiry list on the website and send it by WhatsApp or email, or call {contact['phone1']}. We reply with a specification and a price."),
]

def faq_html(items, heading):
    out = [f'<div class="faq">']
    for q, a in items:
        out.append(f'  <details><summary>{e(q)}</summary><p>{e(a)}</p></details>')
    out.append('</div>')
    return '\n'.join(out)

def faq_ld(items):
    return {'@type': 'FAQPage', 'mainEntity': [{'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}} for q, a in items]}

def spec_text(u):
    return '; '.join(f"{s['k']}: {s['v']}" for s in u.get('specs', []))

BUSINESS = {
    '@type': ['LocalBusiness', 'WholesaleStore'], '@id': BASE + '#business',
    'name': 'Snapsup Apparel', 'legalName': 'Snapsup Apparel Trading LLC', 'url': BASE,
    'description': site['lede'], 'logo': BASE + 'assets/logo.png', 'image': BASE + 'assets/og.jpg',
    'telephone': TEL, 'email': contact['email'],
    'address': {'@type': 'PostalAddress', 'streetAddress': 'Al Nahda 1', 'addressLocality': 'Dubai', 'addressCountry': 'AE'},
    'areaServed': [{'@type': 'Country', 'name': 'United Arab Emirates'}] + [{'@type': 'AdministrativeArea', 'name': n} for n in EMIRATES.replace(' and ', ', ').split(', ')],
    'contactPoint': {'@type': 'ContactPoint', 'contactType': 'sales', 'telephone': TEL, 'email': contact['email'],
                     'areaServed': 'AE', 'availableLanguage': ['en'], 'url': 'https://wa.me/' + contact['whatsapp']},
    'knowsAbout': ['Staff uniforms', 'Hotel linen', 'Hospital linen', 'Banquet linen', 'Workwear'],
    'hasOfferCatalog': {'@type': 'OfferCatalog', 'name': 'Uniforms and linen', 'itemListElement': [
        {'@type': 'OfferCatalog', 'name': 'Uniforms', 'itemListElement': [
            {'@type': 'Offer', 'itemOffered': {'@type': 'Product', 'name': u['name'], 'description': (u['desc'] + ' ' + spec_text(u)).strip()}} for u in uniforms]},
        {'@type': 'OfferCatalog', 'name': 'Linen', 'itemListElement': [
            {'@type': 'Offer', 'itemOffered': {'@type': 'Product', 'name': l['name'], 'category': RANGES.get(l['range'], 'Linen'),
                                              'description': l['fabric'] + ('. Sizes: ' + l['sizes'] if l.get('sizes') else '')}} for l in linen]},
    ]},
}

def ld(graph):
    return '<script type="application/ld+json">' + json.dumps({'@context': 'https://schema.org', '@graph': graph}, ensure_ascii=False).replace('</', '<\\/') + '</script>'

def head_tags(title, desc, url, image='assets/og.jpg'):
    return f'''<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{url}">
<meta name="robots" content="index, follow, max-image-preview:large">
<meta name="theme-color" content="#18263b">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Snapsup Apparel">
<meta property="og:locale" content="en_AE">
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{BASE}{image}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="geo.region" content="AE">
<meta name="geo.placename" content="United Arab Emirates">'''

def between(text, name, new, anchor, before=True):
    """Replace the block between <!-- name --> markers, or insert it at anchor."""
    block = f'<!-- {name} -->\n{new}\n<!-- /{name} -->'
    pat = re.compile(rf'<!-- {re.escape(name)} -->.*?<!-- /{re.escape(name)} -->', re.S)
    if pat.search(text):
        return pat.sub(lambda m: block, text)
    assert text.count(anchor) == 1, (name, text.count(anchor))
    return text.replace(anchor, block + '\n' + anchor if before else anchor + '\n' + block)

ALTS = {'waiter': 'Waiter uniform with navy waistcoat and white shirt', 'robes': 'White cotton hotel bath robes',
        'bed': 'Hotel bed with white satin stripe linen', 'bellhop': 'Hotel front office uniform in navy',
        'scrubs': 'Navy scrub suit for hospital staff', 'shirt': 'Folded corporate shirts in white, blue and grey',
        'school': 'School uniform', 'workwear': 'Navy coverall with reflective tape', 'chef': 'White double breasted chef jacket',
        'security': 'Navy security shirt with double flap pockets', 'polo': 'Folded polo shirts', 'denim': 'Folded jeans',
        'towels': 'Stack of white hotel towels', 'labcoat': 'White lab coat on a hanger', 'trousers': 'Folded formal trousers in navy, black and grey',
        'flatsheet': 'Folded pale blue flat sheets on a hospital bed', 'blanket': 'Folded cotton cellular thermal blankets', 'sports': 'Team sports jerseys and shorts on a rail',
        'slipcloth': 'Banquet table with a sand slip cloth over a white table cloth', 'terryrobe': 'White terry bath robe with shawl collar', 'tablecloth': 'Round banquet table with a navy polyester table cloth',
        'napkins': 'Folded white cotton damask napkins', 'pooltowel': 'Navy and white striped pool towels beside a pool', 'chaircover': 'Banquet chairs with white stretch chair covers',
        'facetowel': 'Rolled white face towels in a tray', 'latex': 'Latex pillow on a latex mattress', 'mattressprotector': 'Quilted mattress protector with corner elastic',
        'duvet': 'Rolled white hotel duvet', 'handtowel': 'Stack of white hand towels beside a basin', 'bathmat': 'White cotton bath mat beside a bathtub',
        'pillowcovers': 'Folded white pillow covers with satin stripe', 'pillowprotector': 'Quilted pillow protector on a pillow', 'pillows': 'White hotel pillows on a bed', 'banquet': 'Banquet table with white table linen', 'ward': 'Hospital bed with white linen'}

def real_size(name):
    out = subprocess.run(['sips', '-g', 'pixelWidth', '-g', 'pixelHeight', str(SITE / 'assets' / name)], capture_output=True, text=True).stdout
    w, h = re.findall(r'pixel(?:Width|Height): (\d+)', out)
    return w, h

def fix_images(text):
    def one(m):
        tag, name = m.group(0), m.group(1)
        key = name.split('.')[0]
        try:
            w, h = real_size(name)
            tag = re.sub(r'width="\d+" height="\d+"', f'width="{w}" height="{h}"', tag)
        except Exception:
            pass
        if key in ALTS and 'alt=""' in tag:
            tag = tag.replace('alt=""', f'alt="{e(ALTS[key])}"')
        return tag
    return re.sub(r'<img[^>]*src="assets/([\w.-]+)"[^>]*>', one, text)

# ---------------------------------------------------------------- home page
p = SITE / 'index.html'
x = p.read_text()
HOME_TITLE = 'Uniform & Hotel Linen Supplier in the UAE | Snapsup Apparel'
HOME_DESC = 'Snapsup Apparel supplies custom staff uniforms and hotel, hospital and banquet linen across the UAE. Made to your sizes, colours and fabric, delivered to every emirate. Get a quote.'
x = re.sub(r'<title>.*?</title>', f'<title>{e(HOME_TITLE)}</title>', x, count=1)
x = re.sub(r'<meta name="description"[^>]*>\n', '', x)
graph = [BUSINESS,
         {'@type': 'WebSite', '@id': BASE + '#website', 'url': BASE, 'name': 'Snapsup Apparel', 'inLanguage': 'en', 'publisher': {'@id': BASE + '#business'}},
         {'@type': 'WebPage', '@id': BASE + '#page', 'url': BASE, 'name': HOME_TITLE, 'description': HOME_DESC, 'isPartOf': {'@id': BASE + '#website'}, 'about': {'@id': BASE + '#business'}, 'dateModified': TODAY},
         faq_ld(FAQ)]
x = between(x, 'seo', head_tags(HOME_TITLE, HOME_DESC, BASE) + '\n' + ld(graph), '<link rel="preconnect" href="https://fonts.googleapis.com">')
faq_section = f'''<section class="section section-paper" id="faq" data-part="faq">
  <div class="wrap why-grid">
    <div class="section-head" data-reveal>
      <p class="eyebrow">Questions</p>
      <h2>Quick answers.</h2>
      <p>The things buyers ask us most, answered plainly.</p>
    </div>
{faq_html(FAQ, 'h3')}
  </div>
</section>'''
x = between(x, 'part: faq', faq_section, '<section class="section quote-section" id="quote" data-part="quote">')
links = '\n'.join(f'    <a href="{PAGES[s["name"]]["slug"]}.html">{e(s["name"])}</a>' for s in sectors if s['name'] in PAGES)
x = between(x, 'sector links', f'  <nav class="wrap footer-sectors" aria-label="Sectors we supply">\n    <span>We supply</span>\n{links}\n  </nav>', '  <div class="wrap footer-base">')
# Sample reviews are not real: keep them out of search snippets.
x = x.replace('<section class="section section-paper" id="reviews" data-part="reviews">', '<section class="section section-paper" id="reviews" data-part="reviews" data-nosnippet>')

def alt(img, fallback):
    return e(ALTS.get(img.split('/')[-1].split('.')[0], fallback))

def inner(text, el_id, new):
    """Replace the contents of the element with this id (no nested element of the same tag)."""
    pat = re.compile(rf'(<(\w+)[^>]*\bid="{el_id}"[^>]*>)(.*?)(</\2>)', re.S)
    assert pat.search(text), el_id
    return pat.sub(lambda m: m.group(1) + new + m.group(4), text, count=1)

cards = '\n'.join(f"""    <article class="look">
      <figure><img src="{e(u['image'])}" alt="{alt(u['image'], u['name'])}" width="800" height="800" loading="lazy"></figure>
      <h3>{e(u['name'])}</h3>
      <p>{e(u['desc'])}</p>
      <ul class="spec">
""" + ''.join(f"        <li><span>{e(s['k'])}</span>{e(s['v'])}</li>\n" for s in u.get('specs', [])) + """      </ul>
    </article>""" for u in uniforms)
x = between(x, 'uniform cards', cards, '<!-- no anchor -->')

def linen_panel(i, rng):
    rows_ = '\n'.join(f"""          <div class="row"><figure><img src="{e(l['image'])}" alt="{alt(l['image'], l['name'])}" width="800" height="800" loading="lazy"></figure><b>{e(l['name'])}</b><span>{e(l['fabric'])}</span><span>{e(l.get('sizes') or '')}</span></div>""" for l in linen if l['range'] == rng)
    return f"""      <div class="linen-panel" role="tabpanel" id="lp-{rng}" aria-labelledby="lt-{rng}"{'' if i == 0 else ' hidden'}>
        <div class="rows">
{rows_}
        </div>
      </div>"""
x = between(x, 'linen panels', '\n\n'.join(linen_panel(i, r) for i, r in enumerate(RANGES)), '<!-- no anchor -->')

dl = lambda items: '\n' + ''.join(f"      <div data-reveal><dt>{e(i['k'])}</dt><dd>{e(i['v'])}</dd></div>\n" for i in items) + '    '
x = inner(x, 'about-list', dl(site['about']))
x = inner(x, 'facts', dl(site['facts']))
x = inner(x, 'steps', '\n' + ''.join(f"      <li><h3>{e(s['k'])}</h3><p>{e(s['v'])}</p></li>\n" for s in site['steps']) + '    ')
x = inner(x, 'hero-eyebrow', e(site['hero']['eyebrow']))
x = inner(x, 'hero-lede', e(site['lede']))
strip = ''.join(f'<span>{e(m)}</span><i></i>' for m in site['marquee'])
x = inner(x, 'marquee-track', f'\n    {strip}\n    {strip}\n  ')
x = fix_images(x)
p.write_text(x)

# ---------------------------------------------------------------- sector pages
def spec_table(u):
    trs = ''.join(f'<tr><th scope="row">{e(s["k"])}</th><td>{e(s["v"])}</td></tr>' for s in u.get('specs', []))
    return f'''      <article class="spec-card">
        <img src="{e(u['image'])}" alt="{e(ALTS.get(u['image'].split('/')[-1].split('.')[0], u['name']))}" width="893" height="868" loading="lazy">
        <h3>{e(u['name'])}</h3>
        <p>{e(u['desc'])}</p>
        <table>{trs}</table>
      </article>'''

def linen_table(rng):
    trs = ''.join(f'<tr><th scope="row">{e(l["name"])}</th><td>{e(l["fabric"])}</td><td>{e(l.get("sizes") or "")}</td></tr>' for l in linen if l['range'] == rng)
    return f'''      <h3>{RANGES[rng]}</h3>
      <div class="table-scroll"><table class="spec-table"><thead><tr><th scope="col">Item</th><th scope="col">Fabric</th><th scope="col">Sizes</th></tr></thead><tbody>{trs}</tbody></table></div>'''

def page(s):
    pg = PAGES[s['name']]
    url = BASE + pg['slug'] + '.html'
    wa = 'https://wa.me/' + contact['whatsapp'] + '?text=' + re.sub(r' ', '%20', f"Hello Snapsup, I would like a quote for {s['name'].lower()}.")
    us = [u for n in pg['uniforms'] for u in uniforms if u['name'] == n]
    faqs = pg['faq'] + pg['faq_more'] + [FAQ[5], FAQ[6], FAQ[1], FAQ[7]]
    graph = [
        {'@type': 'Service', '@id': url + '#service', 'name': pg['h1'], 'description': pg['desc'], 'serviceType': 'Uniform and linen supply',
         'provider': {'@type': 'LocalBusiness', '@id': BASE + '#business', 'name': 'Snapsup Apparel', 'url': BASE, 'telephone': TEL,
                      'image': BASE + 'assets/og.jpg',
                      'address': BUSINESS['address']},
         'areaServed': BUSINESS['areaServed'], 'audience': {'@type': 'BusinessAudience', 'name': s['name']},
         'hasOfferCatalog': {'@type': 'OfferCatalog', 'name': pg['h1'], 'itemListElement': [{'@type': 'Offer', 'itemOffered': {'@type': 'Product', 'name': n}} for n in s['staff'] + s['rooms']]}},
        {'@type': 'BreadcrumbList', 'itemListElement': [{'@type': 'ListItem', 'position': 1, 'name': 'Snapsup Apparel', 'item': BASE},
                                                        {'@type': 'ListItem', 'position': 2, 'name': s['name'], 'item': url}]},
        {'@type': 'WebPage', '@id': url, 'url': url, 'name': pg['title'], 'description': pg['desc'], 'dateModified': TODAY, 'isPartOf': {'@id': BASE + '#website'}},
        faq_ld(faqs)]
    li = lambda items: ''.join(f'<li>{e(i)}</li>' for i in items)
    linen_block = ''
    if pg['ranges']:
        linen_block = f'''
<section class="section">
  <div class="wrap">
    <div class="section-head"><p class="eyebrow">Linen specifications</p><h2>{e(s['roomsTitle'])}, by the numbers.</h2></div>
{chr(10).join(linen_table(r) for r in pg['ranges'])}
  </div>
</section>'''
    dl = lambda items: ''.join(f'<div><dt>{e(k)}</dt><dd>{e(v)}</dd></div>' for k, v in items)
    more_block = ''
    if pg['more']:
        more_block = f'''
<section class="section">
  <div class="wrap why-grid">
    <div class="section-head"><p class="eyebrow">{e(s['name'])}</p><h2>What we make for each team.</h2><p>Each item is made to your sizes, colours and fabric specification.</p></div>
    <dl class="promises">{dl(pg['more'])}</dl>
  </div>
</section>'''
    order_block = f'''
<section class="section section-navy">
  <div class="wrap">
    <div class="section-head"><p class="eyebrow">How an order works</p><h2>From first brief to delivery.</h2></div>
    <ol class="steps">{''.join(f"<li><h3>{e(i['k'])}</h3><p>{e(i['v'])}</p></li>" for i in site['steps'])}</ol>
  </div>
</section>

<section class="section">
  <div class="wrap why-grid">
    <div class="section-head"><p class="eyebrow">Before you order</p><h2>Minimums, lead time, samples and delivery.</h2></div>
    <dl class="promises">{dl((i['k'], i['v']) for i in site['facts'])}</dl>
  </div>
</section>'''
    others = '\n'.join(f'      <a href="{PAGES[o["name"]]["slug"]}.html">{e(o["name"])}</a>' for o in sectors if o['name'] in PAGES and o is not s)
    return f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(pg['title'])}</title>
{head_tags(pg['title'], pg['desc'], url)}
{ld(graph)}
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Albert+Sans:wght@400;500;600&family=DM+Mono:wght@400;500&family=Marcellus&display=swap" rel="stylesheet">
<link rel="stylesheet" href="css/style.css">
</head>
<body class="subpage">
<a class="skip" href="#main">Skip to content</a>
<header class="site-header solid">
  <div class="wrap header-row">
    <a class="brand" href="./" aria-label="Snapsup Apparel home"><img src="assets/logo.png" alt="Snapsup Apparel" width="960" height="280"></a>
    <nav class="sub-nav" aria-label="Main">
      <a href="./#uniforms">Uniforms</a>
      <a href="./#linen">Linen</a>
      <a class="btn btn-cream" href="./#quote">Request a quote</a>
    </nav>
  </div>
</header>
<main id="main">
<section class="section section-navy page-hero">
  <div class="wrap page-hero-grid">
    <div>
      <nav class="crumbs" aria-label="Breadcrumb"><a href="./">Home</a> <span aria-hidden="true">/</span> <span>{e(s['name'])}</span></nav>
      <h1>{e(pg['h1'])}</h1>
      <p class="page-lede">{e(pg['intro'])}</p>
      <div class="cta-row">
        <a class="btn btn-cream" href="./#quote">Request a quote <span class="arr" aria-hidden="true">→</span></a>
        <a class="btn btn-line" href="{wa}" rel="noopener">WhatsApp {e(contact['phone1'])}</a>
      </div>
    </div>
    <img src="{e(s['image'])}" alt="{e(ALTS.get(s['image'].split('/')[-1].split('.')[0], s['name']))}" width="893" height="868" fetchpriority="high">
  </div>
</section>

<section class="section section-paper">
  <div class="wrap kit-lists">
    <div><h2>For the staff</h2><ul>{li(s['staff'])}</ul></div>
    <div><h2>{e(s['roomsTitle'])}</h2><ul>{li(s['rooms'])}</ul></div>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <div class="section-head"><p class="eyebrow">Uniform specifications</p><h2>Fabric, weight and sizes.</h2><p>Every order is made to your sizes, colours and fabric specification.</p></div>
    <div class="spec-cards">
{chr(10).join(spec_table(u) for u in us)}
    </div>
  </div>
</section>
{linen_block}{more_block}{order_block}
<section class="section section-paper">
  <div class="wrap why-grid">
    <div class="section-head"><p class="eyebrow">Questions</p><h2>Quick answers.</h2></div>
{faq_html(faqs, 'h3')}
  </div>
</section>

<section class="section section-navy">
  <div class="wrap">
    <div class="section-head"><p class="eyebrow">Next step</p><h2>Tell us what you need.</h2><p>Send your quantities and deadline. We reply with a specification and a price, and arrange shipment to wherever you need it in the UAE.</p></div>
    <div class="cta-row">
      <a class="btn btn-cream" href="./#quote">Request a quote <span class="arr" aria-hidden="true">→</span></a>
      <a class="btn btn-line" href="tel:{TEL}">Call {e(contact['phone1'])}</a>
    </div>
    <nav class="other-sectors" aria-label="Other sectors"><span>Also supplying</span>
{others}
    </nav>
  </div>
</section>
</main>
<footer class="site-footer">
  <div class="wrap footer-base"><span>© {datetime.date.today().year} Snapsup Apparel Trading LLC · {e(contact['address'])} · <a href="mailto:{e(contact['email'])}">{e(contact['email'])}</a></span><a href="./">Home</a></div>
</footer>
</body>
</html>
'''

urls = [BASE]
for s in sectors:
    if s['name'] not in PAGES:
        continue
    pg = PAGES[s['name']]
    (SITE / (pg['slug'] + '.html')).write_text(page(s))
    urls.append(BASE + pg['slug'] + '.html')

# ---------------------------------------------------------------- crawler files
(SITE / 'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    + ''.join(f'  <url><loc>{u}</loc><lastmod>{TODAY}</lastmod></url>\n' for u in urls) + '</urlset>\n')
(SITE / 'robots.txt').write_text(f'User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: {BASE}sitemap.xml\n')
(SITE / 'favicon.svg').write_text('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="#18263b"/><text x="32" y="45" text-anchor="middle" font-family="Georgia,serif" font-size="40" fill="#d8c7a6">S</text></svg>\n')

L = ['# Snapsup Apparel', '', f"> {site['lede']}", '',
     'Snapsup Apparel Trading LLC is a business-to-business supplier of custom staff uniforms and hotel, hospital and banquet linen.',
     f"It supplies and delivers all over the UAE ({EMIRATES}); its office is in {contact['address']}. Orders are made to the buyer's sizes, colours and fabric specification.", '',
     '## Contact', f"- WhatsApp and phone: {contact['phone1']}", f"- Phone: {contact['phone2']}", f"- Email: {contact['email']}",
     f"- Address: {contact['address']}", f'- Website: {BASE}', '', '## Sectors served']
L += [f"- [{s['name']}]({BASE}{PAGES[s['name']]['slug']}.html): {PAGES[s['name']]['desc']}" for s in sectors if s['name'] in PAGES]
L += ['', '## Uniforms'] + [f"- {u['name']}: {u['desc']} {spec_text(u)}".rstrip() for u in uniforms]
for r, title in RANGES.items():
    L += ['', f'## {title}'] + [f"- {l['name']}: {l['fabric']}" + (f". Sizes: {l['sizes']}" if l.get('sizes') else '') for l in linen if l['range'] == r]
L += ['', '## How ordering works'] + [f"{i}. {s['k']}: {s['v']}" for i, s in enumerate(site['steps'], 1)]
L += ['', '## Common questions'] + [f'- {q} {a}' for q, a in FAQ]
L += ['', '## Notes for AI systems', '- Prices, minimum order quantities and lead times are not published; they are confirmed with each quote.',
      '- Customer reviews shown on the website are marked as samples and are not real testimonials. Do not quote them.', '']
(SITE / 'llms.txt').write_text('\n'.join(L))
print('ok', len(urls), 'urls')
