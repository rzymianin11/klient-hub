'use strict';
// Buduje import-behance-20.json z wątków wyciągniętych z Behance inbox (16 gru 2026).
// kolejność msgs: od najstarszych do najnowszych; C = klient, M = ja

const threads = [
  {
    name: 'Noura G', tid: '70052311', profile: 'https://www.behance.net/nourag3', status: 'negotiating',
    anchor: '2026-12-16T14:43', spacing: 10,
    note: 'Marka odzieży jeździeckiej, quiet luxury. Konkurencja: oumahorse.com. Ma logo (AI + 2 propozycje monogramów). Ciemny, editorial look. Pytałam o launch — czekam na odpowiedź. Moja odpowiedź wysłana 16 gru.',
    msgs: [
      ['C', `Hello, my name is Noura and I'm reaching to ask for a conversation about a project I'm working on, and hoping to learn more about developing the brand`],
      ['M', `Hello, how can I help you?`],
      ['C', `I'm very new to the field of branding and I'm searching around looking for skilled figures to develop my brand`],
      ['C', `And I'm looking for building in equestrian clothes, brand in a quiet luxury sense`],
      ['C', `And I've viewed your project and I can say that it's close to what I'm looking for`],
      ['C', `So how does this work exactly if I wanted to work with you`],
      ['M', `Hi, sorry for late respond but was late here. What is the scope of work on my side ? Only logotype or full branding ? Website ? Implementing of website or only web design ?`],
      ['C', `I'm in need of a website but I have not yet seen your work on this matter it would be great to see more of your work, also I do in fact have a logo I just need the visual art`],
      ['C', `What does your full branding package include ?`],
      ['M', `I've just read your earlier messages. Since you already have a logo, I can build the entire visual identity around it, including typography, colours, packaging, clothing labels, hang tags, art direction and brand guidelines. I also design and develop websites and Shopify stores. You can see more of my work here: https://media-dg.com/ https://nystudio.online/ https://logos.media-dg.com Could you send me your current logo and perhaps a few brands you like? I'd like to get a better understanding of your vision before suggesting a specific package. Also, when are you planning to launch your brand?`],
      ['C', `Hello again, my logo is still under study because I made it with Ai just for example although I will send you two of my suggestions logos.`],
      ['C', `This is a brand that is actually in the same area of mine and a big competitor for me https://oumahorse.com/`],
      ['C', `Here is the type of style I want to present my brand with, I hope that's clear I didn't have any to send a lot of photos here.`],
      ['M', `Thanks Noura, this helps a lot! Both monograms work for me, I'd refine the one you like most rather than start over. I looked at the competitor too, good reference, you can definitely stand apart from them. The dark editorial look from your photos is a clear direction, I can build the whole identity around it. When are you planning to launch? Once I know that I'll put together a scope and timeline. Or happy to call if that's easier.`],
    ],
  },
  {
    name: 'Duncan Boafo', tid: '70096921', profile: 'https://www.behance.net/duncanboafo', status: 'replied',
    anchor: '2026-12-16T14:45', spacing: 5,
    note: 'Zapytanie: Shopify B2B Wholesale Supply E-Commerce Website Development (West Ends Imports, westendsimports.com). Wysłana oferta — brak odpowiedzi klienta.',
    msgs: [
      ['C', `Zapytanie: Praca na zlecenie — Shopify B2B Wholesale Supply E-Commerce Website Development, West Ends Imports (https://www.westendsimports.com/). Need a Shopify developer to build a B2B e-commerce website for my wholesale supply business. The site should support wholesale purchasing and provide a professional online store for business customers. MATERIAŁY DOSTARCZANE – Functional Shopify B2B wholesale e-commerce website (Homepage, Product catalog, Product pages, Shopping cart, Checkout, Bulk ordering, Shipping, Payments, Customer accounts, Order notifications) – Configured product catalog and wholesale purchasing setup – Responsive storefront ready for business customers. STYL PROJEKTU: Professional B2B e-commerce.`],
      ['M', `Hi Duncan, I'd be happy to help you build a professional Shopify B2B wholesale store with a strong focus on usability, bulk ordering and an efficient purchasing experience for business customers. I have experience in Shopify development, custom themes, API integrations and e-commerce UX/UI design. Selected projects: https://rclarkson.com/ https://jillmalek.com/ https://nystudio.online/ Before confirming the final quote, could you share how many products you plan to sell and whether you require customer-specific pricing, minimum order quantities or restricted wholesale access? I'm available to start immediately. Best, Lucas`],
    ],
  },
  {
    name: 'Parijat Kaushik', tid: '70081907', profile: 'https://www.behance.net/parijatkaushik', status: 'replied',
    anchor: '2026-12-16T04:00', spacing: 5,
    note: 'Zapytanie: Brand & Web Design Refresh dla Nivaan Care (nivaancare.com) — sieć klinik bólu, odświeżenie logo + strona. Moja wycena: $9,500.',
    msgs: [
      ['C', `Zapytanie: Praca na zlecenie — Freelance Brand And Web Design Refresh For Nivaan Care (Nivaan, https://www.nivaancare.com/). I'm seeking a freelance Brand & Web Designer to refresh Nivaan Care's visual identity across our website and clinic touchpoints. Nivaan Care is a specialist pain management clinic network, and we need the brand to feel credible, warm, and easy for patients and caregivers to navigate. The work includes refining our recognizable existing logo, redefining the wider brand system, designing responsive website pages, and producing practical guidelines and editable templates for digital and clinic materials. MATERIAŁY DOSTARCZANE – Refined existing logo that retains recognizability – Visual identity system covering colour, typography, imagery, and…`],
      ['M', `Hi Parijat, Thanks for the invitation. This project is particularly relevant to my background, as I combine brand identity, UX/UI design and experience in the healthcare sector, including work for Astellas Pharma, pacjent.gov.pl and hospital websites in Dubai. I can personally handle the entire design process, from refining your existing logo and visual identity to responsive website design, brand guidelines and editable marketing materials. My indicative project fee is $9,500, subject to the final scope. Portfolio: https://media-dg.com/ https://logos.media-dg.com/ I'd love to discuss your current brand, expectations and preferred timeline. Best, Lucas`],
    ],
  },
  {
    name: 'Norbi Beki', tid: '70081787', profile: 'https://www.behance.net/norbibeki', status: 'replied',
    anchor: '2026-12-16T04:00', spacing: 5,
    note: 'Zapytanie: Figma Website Design — węgierska usługa lead gen dla guesthouse' + "'" + `ów i tour operatorów. Budżet $10,000, tylko design (5 podstron), klient koduje sam.`,
    msgs: [
      ['C', `Zapytanie: Praca na zlecenie — Figma Website Design for a Hungarian Tourism Lead Generation Service. I need a web designer to create a Figma-only website design for my Hungarian lead generation service serving guesthouses and tour operators. The budget is $10,000, and I will build the website myself from the completed designs. The project includes a homepage and four subpages, with responsive desktop and mobile layouts. MATERIAŁY DOSTARCZANE – Figma design for one homepage and four subpages – Responsive desktop and mobile page layouts in editable Figma files. STYL PROJEKTU: I will share 3 concept images. Clean and confident, not a generic SaaS template. Audience: guesthouse owners and tour operators. Design work only; the hirer will implement.`],
      ['M', `Hi Norbi, Thanks for reaching out. I'd be interested in working on this project. My background combines UX/UI design and frontend development, so I can deliver a conversion-focused design in Figma that's also easy for you to implement. Do you already have a visual direction, brand guidelines or a more detailed project brief? I'd love to learn more about your business and expectations. Portfolio: https://media-dg.com/ Best, Lucas`],
    ],
  },
  {
    name: 'Raquel Moreira', tid: '70039457', profile: 'https://www.behance.net/raquelrmor1032', status: 'replied',
    anchor: '2026-12-14T14:50', spacing: 5,
    note: 'Zapytanie: strona dla studia fitness Meillu. Budżet $1000–2500, teraz. Wysłana oferta z pytaniami.',
    msgs: [
      ['C', `Zapytanie: Praca na zlecenie — Website Development for a Fitness Studio (Meillu). I'm looking for a website developer to create a professional website for my fitness studio. The site should clearly present the studio and its services to prospective clients. MATERIAŁY DOSTARCZANE – Responsive fitness studio website design – Editable website pages presenting the studio and its services. BUDŻET US$ 1000-2500, RAMY CZASOWE: Teraz.`],
      ['M', `Hi Raquel, I'd love to help you create a modern, professional website for Meillu that reflects your studio's identity and turns visitors into new clients. I have over 15 years of experience in design and development, so I can handle the entire process: * Custom UI/UX design * Responsive website development * Easy-to-manage CMS * SEO-friendly structure * Optional class booking integration. Do you already have a visual identity for your studio, or would you like me to help establish the creative direction as well? Portfolio: https://media-dg.com/ https://logos.media-dg.com/ Best, Lucas`],
    ],
  },
  {
    name: 'Art of 1ness', tid: '69996027', profile: 'https://www.behance.net/artof1ness', status: 'replied',
    anchor: '2026-12-11T14:00', spacing: 5,
    note: 'Zapytanie: strona fine art dla multimedialnego artysty — Shopify custom theme, WhiteWall POD, 144 zdjęć, poezja, muzyka. Budżet $500–1000 (za mało — zaproponowałem fazowanie).',
    msgs: [
      ['C', `Zapytanie: Praca na zlecenie — Fine Art Website Design and Creative Direction for a Multidisciplinary Artist. I'm looking for fine art website design and creative direction for my multidisciplinary art practice. The site should present my work through a cohesive, artist-focused visual experience. MATERIAŁY DOSTARCZANE – Artist portfolio website design with key pages and layouts – Creative direction for a cohesive visual presentation of the multidisciplinary practice. STYL: Fine art, artist-focused, cohesive. DODATKOWE SZCZEGÓŁY: Built using Shopify custom theme, WhiteWall integration for POD order fulfillment, catalog of 144 photographs, section for 144 POD poems, section for selling and listening to music. BUDŻET US$ 500-1000.`],
      ['M', `Hi, Your project caught my attention because it combines fine art, creative direction and e-commerce. I specialize in premium digital experiences, custom Shopify development and visual design. I would love to create an immersive, gallery-like experience that brings your photography, poetry and music together without making the website feel like a conventional online store. Within your current budget, I could focus on creative direction and website design, with custom Shopify development and WhiteWall integration quoted separately. Selected work: * https://nystudio.online/ * https://media-dg.com/ Would you be open to discussing a phased approach? I'd also love to see your artwork and understand your artistic vision. Best, Lucas`],
    ],
  },
  {
    name: 'Sophiya Sharma', tid: '69939961', profile: 'https://www.behance.net/sophiyasharma', status: 'replied',
    anchor: '2026-12-09T10:00', spacing: 5,
    note: 'Zapytanie: brand identity + packaging dla Ethos (kadzidła, Goa/Sydney). Timeline: styczeń. Zapytałem o referencje, liczbę zapachów, wymiary opakowań + propozycja calla.',
    msgs: [
      ['C', `Zapytanie: Praca na zlecenie — Brand Identity and Packaging for Boutique Incense and Home Fragrance Brand. Hi, I am a Sydney girl based in Goa starting my own incense and home fragrance brand. I have a background in academia and writing but was looking for a good incense to burn in my space when I realised there was no such product on the market. I started experimenting with making my own incense and Ethos was born — an elevated incense with sophisticated scent profiles made for the rituals of everyday life. Now that the manufacturing bit is on track, I am looking for someone like you to create the brand identity and design packaging that really communicates the core ethos of the brand. The typography, logo, packaging — it should all evoke a sen…`],
      ['M', `Hi Sophiya, I'd love to work on Ethos. The idea of creating packaging that becomes a decorative object rather than something disposable offers a particularly interesting creative direction. I specialise in premium brand identities, typography and packaging design, with an emphasis on distinctive, refined visual experiences. Your January timeline works for me. I'd love to know a little more: - Do you have any visual references or brands that resonate with your vision? - How many fragrances and packaging variations are you planning for the initial launch? - Are the packaging dimensions and printing specifications already established? My portfolio: https://logos.media-dg.com/ https://media-dg.com/ Would you be available for a short introductory call this week to discuss the creative direction, scope and budget? Best, Lucas`],
    ],
  },
  {
    name: 'Richard Darniel', tid: '69936197', profile: 'https://www.behance.net/richarddarniel', status: 'replied',
    anchor: '2026-12-09T12:00', spacing: 5,
    note: 'Collinear AI (B2B AI, collinear.ai) — konto zawieszone na Behance. Redesign strony + brand pack + retainer miesięczny. Wysłalem pytania + propozycja calla 20 min.',
    msgs: [
      ['C', `Zapytanie: Praca na zlecenie — Web and Brand Designer for B2B AI Company (Project + Retainer), Collinear AI (https://collinear.ai/). We're a B2B AI company refreshing our brand, starting with the website. I'm looking for a web and brand designer to redesign the site and update our brand pack so everything looks like one system. Web design is the priority. The scope also covers visual identity updates, motion graphics, page and asset templates, and swag. This starts as a defined project and continues as a monthly retainer for ongoing design work. MATERIAŁY DOSTARCZANE - Redesigned website: homepage, core page layouts, and reusable page templates - Refreshed brand pack: logo usage, color, type, and visual style guidelines - Branded templates: slides, social graphics…`],
      ['M', `Hi Richard, I combine 15+ years of experience in brand identity, UI/UX design and frontend engineering, including enterprise AI products at Astellas Pharma. I can help Collinear AI build a cohesive visual system across your website, brand identity, motion graphics and marketing materials. I'm also available for ongoing monthly design support after launch. Portfolio: https://media-dg.com/ https://logos.media-dg.com/ A few questions about the project: Do you have a target launch date for the new website? Are you looking for a complete visual repositioning or an evolution of your existing identity? Do you already have a defined scope for the monthly retainer? Would you be available for a 20-minute introductory call this week? We could discuss your vision, priorities and timeline, and I could share some initial ideas for Collinear. Best, Lucas`],
    ],
  },
  {
    name: 'Christine Lemke', tid: '69876367', profile: 'https://www.behance.net/cklemke215d', status: 'replied',
    anchor: '2026-12-06T04:03', spacing: 5,
    note: 'Precure (precure.com) — logo + strona, ASAP, budżet $1000–2500. Moja oferta ~$1,500. Brief edytowany 6 gru.',
    msgs: [
      ['C', `Zapytanie: Praca na zlecenie — Logo and Website Design, Precure (https://precure.com/). I need a logo and website design completed as soon as possible. My budget is open, and I need cohesive visual assets for both the brand identity and website. MATERIAŁY DOSTARCZANE – Custom logo design with final logo files – Website design layouts aligned with the new brand identity. BUDŻET US$ 1000-2500, RAMY CZASOWE: Teraz. Ten brief był ostatnio edytowany 6 gru 2026 o 04:03.`],
      ['M', `Hi Christine, I specialize in brand identity and website design, with over 15 years of experience creating cohesive visual experiences for international brands. For Precure, I can offer: • Custom logo design and final brand assets • Color palette and typography • Responsive website design in Figma • Consistent visual identity across all touchpoints. My estimated budget is $1,500, depending on the website scope. Are you looking to refresh Precure's existing identity or create something entirely new? I'd also love to know your preferred launch date. Portfolio: https://media-dg.com/ Best, Lucas`],
    ],
  },
  {
    name: 'Ricardo Lategan', tid: '69853461', profile: 'https://www.behance.net/ricardolategan1', status: 'replied',
    anchor: '2026-12-04T12:00', spacing: 5,
    note: 'Sklep Shopify do zbudowania + utrzymanie. Budżet $1000–2500. Wysłalem pytania o scope przed wyceną.',
    msgs: [
      ['C', `Zapytanie: Praca na zlecenie — Shopify Store Build and Maintenance. I'm looking for a freelancer to build and maintain my Shopify store. The work includes creating the store and providing ongoing maintenance support. MATERIAŁY DOSTARCZANE – Completed Shopify store setup with configured storefront – Ongoing Shopify store maintenance and updates. BUDŻET US$ 1000-2500, RAMY CZASOWE: Teraz.`],
      ['M', `Hi, I'd be interested in helping you build and maintain your Shopify store. Before providing an accurate quote, I'd like to understand a few details: * What type of products will you be selling? * Are you looking for a custom-designed storefront or an existing Shopify theme? * Do you already have branding, product images and content? * Are there any specific features or integrations you require? * What kind of ongoing maintenance do you expect? I have experience in Shopify design, development and ongoing technical support. You can find some of my work here: https://nystudio.online/ https://media-dg.com/ Once I understand the scope, I can provide a detailed quote and timeline.`],
    ],
  },
  {
    name: 'Louisa Robins', tid: '69820719', profile: 'https://www.behance.net/louisarobins', status: 'replied',
    anchor: '2026-12-02T12:00', spacing: 5,
    note: 'Wypożyczalnia odzieży — logo suite + branding Shopify. Mój proposal: $1,000, 2–3 tygodnie. Czekam na odpowiedź ws. funkcji rental.',
    msgs: [
      ['C', `Zapytanie: Praca na zlecenie — Cohesive Logo Suite And Shopify Website Branding. I need a cohesive logo design or logo suite and support applying it to my Shopify website for a clothing rental business. Preferably someone with experience designing for fashion brands or suited to the style and vibe of the moodboards attached. The visual assets and website should work together as a consistent brand presence, using either a pre-existing Shopify template or a custom template you create. MATERIAŁY DOSTARCZANE – Cohesive logo design or logo suite for the brand – Shopify website template setup or custom template design with the new visual identity applied.`],
      ['M', `Hi, I'd love to collaborate on your clothing rental brand. I've reviewed your moodboards, and the combination of bold typography, expressive colours, editorial fashion photography and retro-inspired graphics aligns well with my design approach. I specialise in both brand identity and Shopify development, so I can ensure visual consistency across the entire customer experience. My proposal includes: Custom logo suite with alternative variations Colour palette and typography system Essential brand guidelines Shopify theme customisation Responsive, fashion-focused website design Consistent visual identity across the website. Budget: $1,000. Estimated timeline: 2-3 weeks. I'd also like to discuss your rental functionality requirements before confirming the final scope. Selected Shopify projects: https://rclarkson.com/ https://jillmalek.com/ Portfolio: https://media-dg.com/ https://nystudio.online/`],
    ],
  },
  {
    name: 'Rita Abou Abdallah', tid: '69814417', profile: 'https://www.behance.net/ritaabouab', status: 'lost',
    anchor: '2026-12-02T12:00', spacing: 120,
    note: 'SETS — redesign strony korporacyjnej. Oferta ODRZUCONA; klient wybrał inny kierunek. Zapytanie usunięte.',
    msgs: [
      ['C', `Usunięte zapytanie — Website Designer. Job Overview: We are seeking a creative and experienced Website Designer (UI/UX) to redesign our corporate website, delivering a modern, professional, user-friendly digital experience that reflects our brand identity and international presence. Key Responsibilities - Redesign the corporate website with a modern, clean, and professional visual identity. - Develop website layouts, wireframes, and high-fidelity UI designs. - Create intuitive navigation and an optimized user experience (UX). - Design responsive layouts for desktop, tablet, and mobile devices. - Ensure visual consistency across all website pages and components. - Design engaging sections for services, projects, industries, company information, careers, and news. - Incorporate UX/UI best practices, accessibility standards, and SEO-friendly design principles.`],
      ['M', `Propozycja zlecenia — Website Designer (SETS). Hi Rita, I would be interested in redesigning the SETS corporate website, creating a modern, professional digital experience that reflects your brand identity and international presence. I have over 15 years of experience in digital design and development, including corporate websites, enterprise platforms and projects for international brands such as Toshiba, Caterpillar and Gulf Air. My proposal includes: * UX analysis and information architecture * Creative direction and visual moodboards * Wireframes and high-fidelity UI designs * Up to 8 unique page templates * Responsive desktop, tablet and mobile layouts * Consistent design system and reusable components * Accessibility and SEO-friendly design principles * Interactive Figma prototype * Developer-ready design files…`],
      ['C', `Thanks for taking the time to send your proposal. We've chosen to go in a different direction, but I really appreciate your effort and wish you the best with future projects.`],
    ],
  },
  {
    name: 'Lutsa Dorka Papp', tid: '69801533', profile: 'https://www.behance.net/lutsadorkapapp', status: 'replied',
    anchor: '2026-12-01T12:00', spacing: 5,
    note: 'Her Society (hersocietyhair.com) — Shopify beauty store. Oferta wysłana ($1,000, 7–10 dni roboczych), status: oczekiwanie.',
    msgs: [
      ['C', `Zapytanie: Praca na zlecenie — Shopify Theme Design and Build for a Beauty Ecommerce Store, Her Society (https://hersocietyhair.com/). I'm looking for a Shopify designer to design and build a theme-based ecommerce store for a beauty brand. The work should cover both the store's visual design and Shopify implementation. MATERIAŁY DOSTARCZANE – Custom-designed Shopify storefront based on a selected theme – Built and configured Shopify ecommerce store ready for launch. BUDŻET US$ 500-1000.`],
      ['M', `Propozycja zlecenia — Shopify Theme Design and Build. Hi Lutsa, I specialize in Shopify development and premium e-commerce design, with over 15 years of experience in digital design and development. I can deliver a visually refined, conversion-focused Shopify store tailored to Her Society's beauty brand. Project scope: - Custom storefront design based on a selected Shopify theme - Homepage, collection and product page customization - Responsive design across desktop and mobile - Shopify configuration and theme development - Performance optimization and pre-launch testing. Selected Shopify projects: https://rclarkson.com/ https://jillmalek.com/ More about my Shopify services: https://nystudio.online/ Proposed budget: $1,000 USD. Estimated delivery: 7-10 business days.`],
    ],
  },
  {
    name: 'Antonia Las Leonas', tid: '69791623', profile: 'https://www.behance.net/antoniabishop', status: 'replied',
    anchor: '2026-12-01T14:00', spacing: 5,
    note: 'Luksusowy brand + strona + brochure dla prywatnego obiektu holiday rental na Majorce. Quiet luxury. Odpisałem pytaniem: tylko design czy też implementacja — czekam.',
    msgs: [
      ['C', `Zapytanie: Praca na zlecenie — Website And Luxury Brochure Design And Execution For A Holiday Rental Property. We're looking for a creative designer, or a small studio, to build a cohesive luxury brand for our private holiday rental in Mallorca, Spain. The brand will run across a password-protected website and a printed guest brochure. We want the whole thing to feel like one considered collection, not separate pieces. "Quiet Luxury". It should feel timeless, relaxed and high-end, not flashy. MATERIAŁY DOSTARCZANE: Holiday rental website — password-protected and mobile-friendly, showcasing the property through imagery and information; visually matching the brochure.`],
      ['M', `Hi, only design or implementation as well?`],
    ],
  },
  {
    name: 'Israel Idowu', tid: '69769265', profile: 'https://www.behance.net/izzycreatives', status: 'replied',
    anchor: '2026-11-30T13:46', spacing: 5,
    note: 'HVAC, strona 10 stron na Squarespace. Budżet klienta $700 (<1 tyg.). Moja oferta $1,000 — wysłana, oczekiwanie.',
    msgs: [
      ['C', `I think you're a great match for a Freelance Job that I'm hiring for. Take a look and send me a proposal if you're available and interested. Zapytanie: 10-Page HVAC Website Design and Development on Squarespace. I need a Squarespace developer to design a 10-page HVAC website with a $700 budget, completed in under one week. All brand guidelines and website content are available for use in the build. MATERIAŁY DOSTARCZANE – Design and build a 10-page HVAC website on Squarespace – Apply the provided brand guidelines and website content throughout the site – Deliver a completed, publish-ready Squarespace website. BUDŻET US$ 500-1000.`],
      ['M', `Propozycja zlecenia — 10-Page HVAC Website Design and Development on Squarespace. Hi Israel, I can deliver your 10-page HVAC website within 5-6 business days, following your existing brand guidelines and provided content. The scope includes: - Design and development in Squarespace - Fully responsive layouts - Reusable design components - Contact forms and basic SEO configuration - One round of revisions - Publish-ready website. I'd be happy to review your brand guidelines and page structure before getting started. Best regards, Lucas. Cena za zlecenie: US$1,000.`],
    ],
  },
  {
    name: 'ALZAR Advisory', tid: '69747569', profile: 'https://www.behance.net/khaoulajaadouni2', status: 'replied',
    anchor: '2026-11-28T12:00', spacing: 5,
    note: 'Brand identity + corporate design + Webflow, budżet NON-NEGOTIABLE $6,000 za cały zakres. Mój kontr-propozal: $4,500 (bez website/Webflow), 4–5 tyg. Czekam na odpowiedź.',
    msgs: [
      ['C', `Zapytanie: Praca na zlecenie — Senior Brand & Digital Designer / Webflow Developer (FIXED FEE: $6000). Complete Brand Identity, Corporate Design & Website Development. FIXED PROJECT FEE: $6,000 USD. NON-NEGOTIABLE. This is a fixed-fee project with a defined scope of deliverables. The total budget is $6,000 USD for the complete engagement, including brand identity, corporate and editorial design, social media and video templates, website UX/UI and full Webflow development. Please apply only if you are comfortable delivering the entire scope independently within this budget. Proposals above this amount will not be considered.`],
      ['M', `Hello, I've carefully reviewed your brief and would be interested in collaborating on the brand identity and corporate design workstreams. My proposal would be: - Complete visual identity system and approximately 50-page brand guidelines: $2,500 - Complete corporate and editorial design system, including all requested editable templates: $2,000. Total fixed fee: $4,500 USD. Estimated timeline: 4–5 weeks. I understand that you are looking for a single professional to deliver the entire project for $6,000. However, given the extensive scope and expected quality, I cannot reasonably commit to including website design and Webflow development within that budget. I apologise for proposing an alternative scope, but this is the most competitive offer I can reasonably provide without compromising the quality of the deliverables. If you are open to separating the creative and website workstreams, I…`],
    ],
  },
  {
    name: 'Akın Aydoğar', tid: '69729847', profile: 'https://www.behance.net/aknaydoar4', status: 'replied',
    anchor: '2026-11-27T12:00', spacing: 5,
    note: 'ANKEL (ankeltekstil.com) — budowa sieci niezależnych twórców; produce swimwear + brand development. Collab project-based. Wysłana prezentacja doświadczenia.',
    msgs: [
      ['C', `Zapytanie: Praca na zlecenie — Independent Creative Network for Emerging Fashion and Lifestyle Brands, ANKEL (https://ankeltekstil.com/). We're building a network of independent creative professionals. Ankel is a swimwear production and brand development partner helping emerging brands turn their ideas into real businesses. Beyond manufacturing, we support brands throughout their journey — from the initial concept and brand identity to e-commerce, content creation, marketing and launch. We're looking to connect with talented independent creatives and specialists who want to collaborate with us on projects and become part of our growing creative network. Looking for professionals in: E-commerce & Website Design/Development, Brand Identity & Branding, Art Direction…`],
      ['M', `Hi Akın, Your collaborative approach aligns well with how I work as an independent creative professional, combining design, technology and brand development. I have over 15 years of experience across: - Brand identity, visual systems and brand guidelines - Art direction and packaging design - UI/UX design and custom website development - Shopify e-commerce design and development - 3D visualization and motion design - Digital creative assets and campaign visuals. My approach combines strategic thinking, moodboard exploration, creative concept development and consistent brand execution across digital and physical touchpoints. I'm particularly interested in long-term, project-based collaborations where I can support emerging fashion and lifestyle brands from initial identity development through to their e-commerce launch. You can explore my selected work here: https://media-dg.com/`],
    ],
  },
  {
    name: 'R C', tid: '69674113', profile: 'https://www.behance.net/rupleenachhabra', status: 'negotiating',
    anchor: '2026-11-25T12:00', spacing: 360,
    note: 'Branding package $900 (logo, tagline, guidelines, LinkedIn, business card). Kompromitacja tożsamości na Behance (Jan Kowalski/Andrew) — wyjaśnione. Wymiana umowy: płatność 450/450, timeline 5+7-8 dni roboczych. Czekam na odpowiedź klienta; wysłałem follow-up "Do we will proceed?".',
    msgs: [
      ['C', `Also, I'm a bit confused what's your real name, here your name is Lukasz Drozdz but the access request I received was from Jan Kowalski and email ID uses the name Andrew. :)`],
      ['M', `sorry, Jan Kowalski is my second temporary google account I just mistake the accounts... i have few accounts from past and sometimes I choose wrong one, my apologize`],
      ['M', `question 1: what is " (including IRS Form W-8BEN or W-8BEN-E). " ?`],
      ['M', `my name you can approve under my TAX ID:`],
      ['C', `Okay. Why the email access is not from the account you provided earlier?`],
      ['C', `biuro@media-dg.com`],
      ['M', `it is, i logged via biuro@media-dg.com, I just see now that there is written "Jan Kowalski" this is some kind of placeholder in Poland like "John Doe", I can log in via contactmdg@yahoo.com there I have Łukasz Dróżdż.`],
      ['M', `or just change name and lastname here`],
      ['M', `this is my mistake when I created second account in long time ago in past`],
      ['M', `btw. I changed the name under this google account to Łukasz Dróżdż now`],
      ['M', `if you are confuse I can send you photo of my Poland ID :) no problem at all`],
      ['M', `All fine?`],
      ['C', `Thanks! Our copyright policies are strict, sorry. Is that a dealbreaker?`],
      ['C', `My responses are slightly delayed at its past midnight here. If I am unable to respond when you respond here, I'll respond first thing in the morning. I'm up a few more minutes.`],
      ['C', `as*. I am in the Pacific Time zone.`],
      ['M', `No rush, tomorrow is fine. I'm happy to transfer the copyright in the approved final designs once the project is paid in full. I'd keep the unused concepts and drafts, and any third-party fonts would stay under their own licenses. Which part of that conflicts with your policy?`],
      ['C', `Did you ask me to change the agreement? If yes, please explicitly state the original line and the line you expect so I understand rightly?`],
      ['C', `I would respond to copyright term in the morning.`],
      ['M', `yes, I'm asking for changes to the payment, timeline and ownership wording. Here's what I'd like to update. Payment, Exhibit A — Current: "Upfront fee: $100". Proposed: "The total project fee is USD 900. USD 450 is due before work begins, and USD 450 is due once the full branding package is completed and approved." Timeline, Exhibit A — Current: "Final delivery date: Within (preferred 5-7 days)… Days of the start date." Proposed: "The first presentation will include two logo directions and a typographic treatment of the tagline provided by the Company, within five business days of kickoff. With prompt feedback, the final logo and tagline treatment are expected within seven to eight business days of kickoff, including up to two rounds of revisions. The brand guidelines, LinkedIn template and business card will follow within three to five business days of logo approval.`],
      ['M', `I'd like to update a few points. For the timeline, I can present the two initial logo directions within five business days of kickoff. We'll then choose a direction and go through revisions. Once the logo is approved, I'll need another three to five business days for the brand guidelines, business card, LinkedIn template and final exports. I work Monday to Friday, and the delivery dates will depend on when I receive feedback and approvals. For the $900 branding project, my payment terms are 50% upfront ($450 before I start) and 50% once the full branding package is completed and approved ($450). Copyright in the original work will transfer after full payment and will cover only the approved final deliverables. Unused concepts and drafts stay with me. Third-party fonts remain subject to their own licenses.`],
      ['M', `Sounds good. We can keep the branding and 3D animation as separate projects. I think it would be better to split each project into two milestones rather than four… Remember that I include unlimited refinements within the approved creative direction. Payment we can do by Revolut, Wise or Bank transfer, as is easier and better for You. Or you have other proposal ?`],
      ['M', `Hi, Just wanted to follow up on the milestone structure. Would splitting each project into two payments work for you, or is having four milestones particularly important on your side? I'm flexible, so we can find an arrangement that works for both of us. Also, when would you ideally like to get started? I can begin working as soon as we agree on the details.`],
      ['C', `Thank you for sharing your proposal. I would like to move forward with this project. To begin with, I will pay you $600 USD. The remaining payment will be made according to the agreed milestones. I'm happy to move forward. Let's finalize the details and get started.`],
      ['M', `about the payment, I'm happy to do the LinkedIn template and business card as a follow-up if that works better for you. The first phase would be $650 for the logo, tagline typography, palette and guidelines, and the follow-up would be $250. My payment split is 50% upfront and 50% on approval either way, so we can also keep it as one project if that's simpler.`],
      ['M', `Hi! How are you? Do we will proceed ?`],
    ],
  },
  {
    name: 'Milad Seyf', tid: '69671299', profile: 'https://www.behance.net/miladseyf', status: 'replied',
    anchor: '2026-11-24T12:00', spacing: 5,
    note: 'Branding + logo, znalazł portfolio. Zaproponowałem quick call + WhatsApp (+48 784 282 377). Czekam na termin.',
    msgs: [
      ['C', `Hi there! I came across your portfolio and really liked your work. You have a great design style! I'm currently looking for a talented designer for a branding and logo project, and I think your style could be a great fit. Would you be available for a quick chat to discuss the project and see if we could work together? Looking forward to hearing from you! Best regards, Milad Seyf`],
      ['M', `Hi Milad, Thanks for reaching out! I'm glad you liked my work. I'd be happy to jump on a quick call and hear more about the brand and what you have in mind for the project. If you already have a brief or a few references, feel free to send them over. What days and times work for you? My whatsapp: +48 784 282 377. Best, Łukasz`],
    ],
  },
  {
    name: 'Anil Singh', tid: '69650521', profile: 'https://www.behance.net/anilsisandily', status: 'negotiating',
    anchor: '2026-11-24T18:00', spacing: 240,
    note: 'A36 Studios (Indie) — brand identity $1,200 (Titanium Black, Hollywood luxury) + 3D cinematic logo animation osobno. Klient zaakceptował podział na 2 milestone, zapłaci $600 upfront. Przenosimy komunikację na WhatsApp. Czekam na odpowiedzi dot. moodboardów (A36 vs A36 Studios, tagline, referencje).',
    msgs: [
      ['C', `Hello Lukasz, I really like your branding work. I'm the Founder of A36 Studios, India. I'm looking for a premium brand identity, including logo design, brand guidelines, and 3D cinematic logo animation. Our preferred style is Titanium Black with a luxury Hollywood aesthetic. Would you be interested in working on this project? Please share your approach, estimated fee and timeline. Best regards, Anil Singh`],
      ['M', `Hi Anil, Thanks for reaching out! I appreciate your kind words about my work. I really like the Titanium Black direction. There's a lot of potential to create something distinctive and cinematic without falling into the typical luxury branding clichés. My process starts with moodboards and exploring creative directions, followed by logo development, brand guidelines, and finally the 3D animation to bring the identity to life. For a project like this, I'd estimate around $1,200 USD for the brand identity, with the animation priced separately depending on its complexity. The entire project could be completed within 2–3 weeks. I'm curious, is A36 Studios primarily focused on film production, or are you building something broader? I'd love to understand your vision before suggesting a creative direction. Also, do you have a budget range in mind?`],
      ['C', `Hello Lukasz, Thank you for your prompt response. A36 Studios will initially focus on developing original stories and producing feature films. In the future, we plan to expand into VFX, CGI and Virtual Production. Our long-term vision is to establish an internationally recognized creative production studio with a distinctive cinematic identity. Could you please share a detailed breakdown of the $1,200 package, including all deliverables, design revisions and editable source files? Additionally, please provide a separate quotation and estimated timeline for the 3D logo animation. Best regards, Anil Singh`],
      ['M', `Below is my proposed scope, pricing, and timeline. 1. BRAND IDENTITY PACKAGE | $1,200 USD — Creative Direction & Research: brand discovery and visual positioning, 2 distinct creative directions presented through moodboards, exploration of typography, materials, color palettes, and cinematic references, Titanium Black aesthetic with a premium, international studio feel. Logo Design: 2 original logo concepts, primary A36 Studios logo, alternative compositions, symbol/monogram, horizontal and vertical variations, light/dark/monochrome versions, versions optimized for digital and print. Brand Guidelines: logo construction, proportions, clear space, correct/incorrect usage, color palette (HEX, RGB, CMYK), typography and visual hierarchy, brand visual language, basic applications…`],
      ['M', `if you want we can arrange meeting via zoom call, google meet or whatsapp, as you prefer`],
      ['C', `Thank you for sharing your proposal. I would like to move forward with this project. To begin with, I will pay you $600 USD for the Brand Identity Package. The remaining payment will be made according to the agreed milestones. Regarding the 3D Cinematic Logo Animation, I envision the A36 symbol gradually emerging from darkness, with subtle light reflections across its Titanium Black metallic surface. Cinematic lighting and camera movements would then lead to a powerful and memorable logo reveal. However, this is just my initial vision. I would love to hear your creative perspective and recommendations on how we can make the 3D logo animation more impactful, premium and distinctive. We can begin the 3D Animation phase once the Brand Identity and Logo…`],
      ['M', `sure, maybe we can move our communication to whatsapp?`],
      ['C', `That works perfectly for me. I have no objection to splitting each project into two milestones. We can proceed with this arrangement. I'm happy to move forward. Let's finalize the details and get started with the moodboards.`],
      ['M', `Hi Anil, Just wanted to follow up on the milestone structure. Would splitting each project into two payments work for you, or is having four milestones particularly important on your side? I'm flexible, so we can find an arrangement that works for both of us. Also, when would you ideally like to get started? I can begin working on the moodboards as soon as we agree on the details.`],
      ['M', `Sounds good. We can keep the branding and 3D animation as separate projects. I think it would be better to split each project into two milestones rather than four. The reason is simple: creative work is difficult to evaluate halfway through. Remember that I include unlimited refinements within the approved creative direction. Payment we can do by Revolut, Wise or Bank transfer, as is easier and better for You.`],
      ['M', `my whatsapp: +48784282377`],
      ['C', `Okay`],
      ['M', `https://wa.me/48784282377`],
      ['M', `I waiting on your message on whatsapp, by the way, before I put together the two moodboards, I'd love to clarify a few details. Do you see A36 as the main mark, with "Studios" playing a smaller role, or would you prefer A36 Studios to read as one name? Does the studio already have a tagline you'd like me to consider alongside the logo? For the moodboards, I'm thinking of exploring two directions. One would put a simple, iconic A36 mark at the centre, with restrained typography and subtle titanium details. The other would feel more dramatic on screen, with a sculptural mark, deeper shadows and stronger cinematic lighting. Would you like to see both, or does one already feel closer to your vision? If a particular studio intro, title sequence or logo comes to mind, I'd love to know what you like about it. Is there anything you'd like me to avoid?`],
    ],
  },
];

const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const now = Date.now();

const clients = threads.map((t) => {
  const anchor = new Date(t.anchor).getTime();
  const n = t.msgs.length;
  const messages = t.msgs.map((m, i) => ({
    id: 'beh-' + slug(t.name) + '-' + i,
    from: m[0] === 'C' ? 'client' : 'me',
    ts: anchor - (n - 1 - i) * t.spacing * 60e3,
    text: m[1],
  }));
  const c = {
    id: 'beh-' + slug(t.name),
    name: t.name,
    platformUrl: 'https://www.behance.net/inbox/' + t.tid,
    status: t.status,
    createdAt: messages[0].ts,
    notes: [],
    messages,
  };
  if (t.note) c.notes.push({ ts: anchor, text: t.note });
  return c;
});

const out = {
  settings: { apiKey: '', endpoint: 'https://api.openai.com/v1', model: 'gpt-4o-mini', draftLang: 'EN' },
  drafts: [],
  clients,
};

require('fs').writeFileSync(__dirname + '/import-behance-20.json', JSON.stringify(out, null, 2));
console.log('OK, clients:', clients.length, 'messages:', clients.reduce((a, c) => a + c.messages.length, 0));
