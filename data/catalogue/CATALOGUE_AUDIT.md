# Catalogue audit (2026-11-07)

Counts are computed from `data/catalogue/fragrances.json` (the source of the SQLite database). The catalogue was rebuilt to the brief approved on 2026-11-07: exactly **4 fragrances marketed for men and 4 for women in every family, 48 in all**, popular designer fragrances, and no unisex fragrances. The previous 54-record catalogue (Brief 5) is superseded.

## Distribution

| Family | Men’s | Women’s | Total |
|---|---:|---:|---:|
| Fresh/Citrus | 4 | 4 | 8 |
| Aquatic | 4 | 4 | 8 |
| Floral | 4 | 4 | 8 |
| Woody | 4 | 4 | 8 |
| Amber | 4 | 4 | 8 |
| Gourmand | 4 | 4 | 8 |
| **Total** | **24** | **24** | **48** |

No family is short or over, and no record is marketed as unisex (both tested in `recommender/test_catalogue.py`).

## The catalogue

### Fresh/Citrus

**Men’s**

- Dior Homme Cologne, Eau de Cologne, with a Floral side *(new)*
- Versace Pour Homme, Eau de Toilette, with a Floral side *(new)*
- Chanel Allure Homme Sport, Eau de Toilette, with a Woody side *(new)*
- Dolce&Gabbana Light Blue Pour Homme, Eau de Toilette, with a Woody side *(moved here)*

**Women’s**

- Dolce&Gabbana Light Blue, Eau de Toilette, with a Woody side *(moved here)*
- Elizabeth Arden Green Tea, Scent Spray
- Chanel Chance Eau Fraîche, Eau de Parfum, with a Floral side *(new)*
- Clinique Happy, Eau de Parfum, with a Floral side *(new)*


### Aquatic

**Men’s**

- Giorgio Armani Acqua di Giò, Eau de Toilette, with a Fresh/Citrus side
- Davidoff Cool Water, Eau de Toilette, with a Woody side
- Issey Miyake L’Eau d’Issey pour Homme, Eau de Toilette, with a Woody side
- Bvlgari Aqva pour Homme Marine, Eau de Toilette, with a Fresh/Citrus side

**Women’s**

- Davidoff Cool Water Woman, Eau de Toilette, with a Floral side
- Giorgio Armani Acqua di Gioia, Eau de Parfum, with a Fresh/Citrus side *(new)*
- Issey Miyake L’Eau d’Issey, Eau de Toilette, with a Floral side
- L’Eau Kenzo pour Femme, Eau de Toilette, with a Floral side *(new)*


### Floral

**Men’s**

- Yves Saint Laurent MYSLF, Eau de Parfum, with a Woody side *(new)*
- Givenchy Gentleman Society, Eau de Parfum, with a Woody side *(new)*
- Jean Paul Gaultier Fleur du Male, Eau de Toilette, with an Amber side
- L’Homme Prada, Eau de Toilette, with an Amber side

**Women’s**

- Gucci Bloom, Eau de Parfum *(new)*
- Dior J’adore, Eau de Parfum
- Marc Jacobs Daisy, Eau de Toilette
- Chloé, Eau de Parfum, with a Woody side


### Woody

**Men’s**

- Bleu de Chanel, Eau de Parfum, with a Fresh/Citrus side *(new)*
- Terre d’Hermès, Eau de Toilette, with a Fresh/Citrus side
- Burberry Hero, Eau de Toilette, with a Fresh/Citrus side
- Yves Saint Laurent Y, Eau de Parfum, with a Fresh/Citrus side *(new)*

**Women’s**

- Chloé Nomade, Eau de Parfum, with a Floral side
- Q by Dolce&Gabbana, Eau de Parfum, with a Fresh/Citrus side
- Chanel Coco Mademoiselle, Eau de Parfum Intense, with an Amber side *(new)*
- Guerlain Samsara, Eau de Parfum, with a Floral side *(new)*


### Amber

**Men’s**

- Jean Paul Gaultier Le Male Le Parfum, Eau de Parfum Intense, with a Woody side *(new)*
- Carolina Herrera Bad Boy, Eau de Toilette, with a Woody side
- Tom Ford Noir Extreme, Eau de Parfum, with a Woody side
- Yves Saint Laurent La Nuit de L’Homme, Eau de Toilette, with a Woody side *(new)*

**Women’s**

- Carolina Herrera Good Girl, Eau de Parfum, with a Floral side
- Mugler Alien, Eau de Parfum, with a Floral side *(new)*
- Guerlain Shalimar, Eau de Parfum, with a Gourmand side
- Yves Saint Laurent Opium, Eau de Parfum


### Gourmand

**Men’s**

- Emporio Armani Stronger With You Intensely, Eau de Parfum, with an Amber side *(new)*
- Azzaro The Most Wanted, Eau de Parfum Intense, with an Amber side *(new)*
- Mugler A*Men, Eau de Toilette, with an Amber side *(new)*
- Rabanne 1 Million Lucky, Eau de Toilette, with a Woody side *(new)*

**Women’s**

- Yves Saint Laurent Black Opium, Eau de Parfum, with a Floral side
- Lancôme La Vie Est Belle, Eau de Parfum, with a Floral side *(moved here)*
- Mugler Angel, Eau de Parfum, with an Amber side
- Burberry Goddess, Eau de Parfum, with a Floral side

## Rules applied

- **Family:** Primary family: the fragrance’s dominant overall character, judged against ScentMatch’s six families from its maker’s own notes and description, not from one or two notes. Where the maker states an olfactory family it is recorded in the note, including where the dominant character points elsewhere (marked as a judgement call). Fresh/Citrus (bright, citrus-driven) is kept distinct from Aquatic (watery, marine, ozonic), and Amber (warm, resinous, spicy, balsamic) from Gourmand (distinctly edible: vanilla or sweetness alone doesn’t make a fragrance Gourmand). Secondary family: the family of the next most prominent notes, or null when they don’t point clearly to a second family.
- **Marketed for:** How the brand itself positions the fragrance: ‘women’ or ‘men’ where its own site files or titles it that way, ‘unisex’ where it says the fragrance is for everyone or assigns its fragrances to no gender. Never inferred from the family, the notes or the bottle. It is catalogue information only: the recommender never reads it.
- No family is treated as masculine or feminine. The recommender never reads `marketed_for` (tested by flipping and removing it).
- **Order:** families in the fixed order; within each, men’s and women’s fragrances alternate, starting with the other gender in each successive family, so catalogue order (the selection rule’s last tiebreak, METHODOLOGY.md §6) favours neither.
- **No duplicates:** every (maker, name, concentration) is unique (tested). Line pairs are deliberate men’s and women’s counterparts with different compositions (Acqua di Giò and Acqua di Gioia, Cool Water, L’Eau d’Issey, Light Blue, A*Men and Angel); Fleur du Male and Le Male Le Parfum share the Le Male line but sit in different families; Black Opium (coffee gourmand) and Opium (spicy amber) are different scents.

## Placements that are judgement calls

Where the maker’s own family differs from the dominant character, or names no family that maps onto the six, the record says so and starts “Judgement call”:

- **Dolce&Gabbana Light Blue** (Fresh/Citrus): Judgement call on the dominant character: Dolce&Gabbana states its family as Woody Fruity, but zesty Sicilian lemon and crisp Granny Smith apple lead and cedarwood is the base, so Fresh/Citrus (there is no marine accord, so not Aquatic); secondary family Woody, from cedarwood.
- **Dolce&Gabbana Light Blue Pour Homme** (Fresh/Citrus): Judgement call on the dominant character: Dolce&Gabbana states its family as Woody Aromatic, but effervescent citrus led by Sicilian lemon, with aromatic rosemary, sets its character, so Fresh/Citrus; secondary family Woody, from Indonesian patchouli.
- **Clinique Happy** (Fresh/Citrus): Judgement call on the dominant character: Clinique files it as Floral Fruity, but describes it as ‘citrus-bright’, and its top notes of ruby red grapefruit, mandarin and bergamot lead, so Fresh/Citrus; secondary family Floral, from Hawaiian wedding flower and morning dew orchid. Read through search-engine copies of Clinique’s page, as its site rate-limited automated visits on the day.
- **Davidoff Cool Water** (Aquatic): Judgement call: Davidoff describes peppermint and lavender rising over a marine freshness, without naming a family. Secondary family from oakmoss and sandalwood. Davidoff’s pages differ on the base (amber and musk on one, amber, sandalwood and oakmoss on another), so only shared notes are kept.
- **L’Homme Prada** (Floral): Judgement call, reviewed 2026-11-06. Prada states the family as Fougère Aromatic, which is outside ScentMatch’s six, so the rule falls back on the official notes: neroli, violet, geranium and iris lead them, and Prada builds the scent on ‘the association of iris and amber’. That makes Floral the most defensible primary family, with Amber secondary; Amber is the reasonable alternative reading. Woody is not, because cedarwood and patchouli appear only in the base. Prada’s sites refuse automated visits, so the notes were read from search-engine copies of its official pages.
- **Burberry Hero** (Woody): Judgement call: Burberry names no family. It describes ‘a trio of cedarwood oils’, so Woody; secondary family Fresh/Citrus, from the bergamot that brightens it.
- **Yves Saint Laurent Y** (Woody): Judgement call on the dominant character: Yves Saint Laurent states the family as Aromatic Fougère, outside ScentMatch’s six. Under a fresh opening of apple, ginger and bergamot and a heart of sage and geranium, the intensity of amber wood carries it, so Woody; secondary family Fresh/Citrus, from bergamot. Read through search-engine copies of Yves Saint Laurent’s pages, as its site refuses automated visits.
- **Guerlain Shalimar** (Amber): Judgement call: Guerlain names vanilla as Shalimar’s key note within a base of balms and tonka bean, which places it in Amber. Secondary family from vanilla and the gourmand warmth of tonka bean.
- **Yves Saint Laurent La Nuit de L’Homme** (Amber): Judgement call on the dominant character: Yves Saint Laurent names cardamom, cedar and coumarin as its key notes and calls it warm and spicy. The spicy warmth leads, so Amber; secondary family Woody, from cedar. Read through search-engine copies of Yves Saint Laurent’s pages, as its site refuses automated visits.
- **Yves Saint Laurent Black Opium** (Gourmand): Judgement call: Yves Saint Laurent names coffee, white flowers and vanilla as the key notes. Two of the three are edible accords, so Gourmand, with Floral as the secondary family.
- **Emporio Armani Stronger With You Intensely** (Gourmand): Judgement call on the dominant character: Armani’s US page files it as warm and spicy and its UK page as ambery woody, but its own gift-set copy calls it ‘a gourmand fragrance’ built on a chestnut accord. With pink pepper and lavender over amber wood and vanilla, the sweet chestnut and vanilla are the dominant impression, so Gourmand; secondary family Amber, from amber wood. Read through search-engine copies of Armani’s pages, as its site refuses automated visits.
- **Azzaro The Most Wanted** (Gourmand): Judgement call on the dominant character: Azzaro classes The Most Wanted as a fougère woody ambery fragrance. The Eau de Parfum Intense is cardamom over a toffee accord on amberwood (Ulta, from Azzaro’s copy); the toffee heart is the dominant impression, so Gourmand; secondary family Amber, from amberwood. Not the Parfum, which leads with ginger and woods.
- **Rabanne 1 Million Lucky** (Gourmand): Judgement call on the dominant character: Rabanne describes plum and grapefruit over a hazelnut and honey heart and a woody amber base (Ulta, quoting it, gives the family as green woody). The hazelnut and honey heart is the dominant impression, so Gourmand; secondary family Woody, from cedarwood and the woody base.

Other placements the brief asked to be checked:

- **Men’s Floral.** Dior Homme Original (Dior frames it as an iris with woody notes) and Gucci Guilty Pour Homme (a lavender-led aromatic fougère) were replaced by YSL MYSLF (maker: woody floral, orange blossom heart) and Givenchy Gentleman Society (maker: woody, floral, aromatic, narcissus heart). L’Homme Prada stays: its key notes are iris, neroli and geranium (Prada states Fougère Aromatic, outside the six).
- **Women’s Woody.** Gucci Guilty Pour Femme (lilac and rose) and Narciso Rodriguez For Her (Narciso Rodriguez’s own page: a musc heart with ‘pink floral notes’ of rose and peach) aren’t woods-dominated, and no Dior, Burberry or Gucci women’s mainline is. The four chosen are Chloé Nomade (Chloé: ‘a woody fragrance’, oak moss), Q by Dolce&Gabbana (maker: Woody Fruity), Coco Mademoiselle Eau de Parfum Intense (Chanel: ambery woody, a patchouli overdose) and Samsara (Guerlain: built on sandalwood).
- **Women’s Fresh/Citrus.** Light Blue (maker: Woody Fruity) and Clinique Happy (maker: Floral Fruity) are placed by their dominant citrus character; neither has a marine accord, so neither is Aquatic. Chance Eau Fraîche’s teak is a base note under citron.

## Changes from the 54-record catalogue

**Added (21):** Dior Homme Cologne (Eau de Cologne), Versace Pour Homme (Eau de Toilette), Chanel Allure Homme Sport (Eau de Toilette), Chanel Chance Eau Fraîche (Eau de Parfum), Clinique Happy (Eau de Parfum), Giorgio Armani Acqua di Gioia (Eau de Parfum), L’Eau Kenzo pour Femme (Eau de Toilette), Yves Saint Laurent MYSLF (Eau de Parfum), Gucci Bloom (Eau de Parfum), Givenchy Gentleman Society (Eau de Parfum), Bleu de Chanel (Eau de Parfum), Chanel Coco Mademoiselle (Eau de Parfum Intense), Guerlain Samsara (Eau de Parfum), Yves Saint Laurent Y (Eau de Parfum), Jean Paul Gaultier Le Male Le Parfum (Eau de Parfum Intense), Mugler Alien (Eau de Parfum), Yves Saint Laurent La Nuit de L’Homme (Eau de Toilette), Emporio Armani Stronger With You Intensely (Eau de Parfum), Azzaro The Most Wanted (Eau de Parfum Intense), Mugler A*Men (Eau de Toilette), Rabanne 1 Million Lucky (Eau de Toilette).

**Moved (3):** Dolce&Gabbana Light Blue: Woody → Fresh/Citrus; Dolce&Gabbana Light Blue Pour Homme: Woody → Fresh/Citrus; Lancôme La Vie Est Belle: Floral → Gourmand.

**Removed (27):**

- Acqua di Parma Colonia (Eau de Cologne): unisex (replaced by Light Blue Pour Homme in men’s Fresh/Citrus)
- Jo Malone London Lime Basil & Mandarin (Cologne): unisex: the catalogue now holds only fragrances marketed for men or for women
- Le Labo Bergamote 22 (Eau de Parfum): unisex: the catalogue now holds only fragrances marketed for men or for women
- Calvin Klein CK One (Eau de Toilette): unisex: the catalogue now holds only fragrances marketed for men or for women
- Diptyque Do Son (Eau de Toilette): unisex: the catalogue now holds only fragrances marketed for men or for women
- Le Labo Santal 33 (Eau de Parfum): unisex: the catalogue now holds only fragrances marketed for men or for women
- Diptyque Tam Dao (Eau de Toilette): unisex: the catalogue now holds only fragrances marketed for men or for women
- Byredo Gypsy Water (Eau de Parfum): unisex: the catalogue now holds only fragrances marketed for men or for women
- Jo Malone London Wood Sage & Sea Salt (Cologne): unisex: the catalogue now holds only fragrances marketed for men or for women
- Maison Francis Kurkdjian Baccarat Rouge 540 (Eau de Parfum): unisex: the catalogue now holds only fragrances marketed for men or for women
- Tom Ford Tobacco Vanille (Eau de Parfum): unisex: the catalogue now holds only fragrances marketed for men or for women
- Prada Candy (Eau de Parfum): replaced by La Vie Est Belle (moved to Gourmand)
- Kayali Vanilla | 28 (Eau de Parfum): unisex: the catalogue now holds only fragrances marketed for men or for women
- Clinique Happy For Men (Eau de Toilette): replaced by better-known men’s citrus fragrances
- Creed Aventus For Her (Eau de Parfum): niche flanker; replaced by Chanel Coco Mademoiselle Intense and Guerlain Samsara
- Jean Paul Gaultier Scandal pour Homme (Eau de Toilette): replaced by YSL La Nuit de L’Homme and Le Male Le Parfum
- Parfums de Marly Althaïr Exclusif (Parfum): niche; replaced by designer gourmands
- Azzaro Chrome (Eau de Toilette): replaced by better-known men’s citrus fragrances; its maker names aquatic among its families
- Penhaligon’s Blenheim Bouquet (Eau de Toilette): niche; replaced by better-known men’s citrus fragrances
- Burberry Weekend for Men (Eau de Toilette): replaced by better-known men’s citrus fragrances
- Penhaligon’s Solaris (Eau de Parfum): niche; replaced by Chanel Chance Eau Fraîche and Clinique Happy
- Carolina Herrera 212 Men NYC (Eau de Toilette): weakly floral (aromatic floral woody); replaced by clearer men’s florals
- Penhaligon’s Much Ado About the Duke (Eau de Parfum): niche; replaced by YSL MYSLF and Givenchy Gentleman Society
- Jean Paul Gaultier Le Beau (Eau de Toilette): replaced by Bleu de Chanel and YSL Y
- Jean Paul Gaultier Le Male (Eau de Toilette): replaced by its Le Parfum (eau de parfum intense) version
- Jean Paul Gaultier La Belle (Eau de Parfum): replaced by Mugler Alien
- Penhaligon’s Fortuitous Finley (Eau de Parfum): niche; replaced by designer gourmands

Removed records are gone from the JSON and the rebuilt database, so their pages, filters and recommendations no longer exist (the API returns 404 for their ids). Their photographs were moved out of `frontend/public/images/fragrances/` and `data/catalogue/photo-sources/`.

## What couldn’t be verified directly

- **Makers’ sites that refuse automated visits** (Dior, Chanel, YSL, Armani, Mugler, Givenchy, Guerlain, Versace, Kenzo, Lancôme, Prada, Hermès): their pages were read through search-engine copies.
- **Gucci:** its site doesn’t answer automated visits and no search-engine copy was available, so Gucci Bloom’s notes come from LOOKFANTASTIC’s product page and its official link goes to Gucci’s home page.
- **Availability:** Allure Homme Sport is still sold by Chanel’s regional sites and stockists (Myer, Sephora France), though one fragrance database reports production may have stopped. Fleur du Male was listed as an online exclusive and out of stock when last checked on Jean Paul Gaultier’s site.

Each record also lists its sources and how its maker positions it (`marketed_for_note`).
