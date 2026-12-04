# Cinemaze redesign contract

Mode: Operate, with cinematic discovery.
Authority: The user's supplied Apple TV / Netflix / Liquid Glass brief overrides the concept seed alternatives (seed:8984b39636ea6ebc).
Build: Code-led app screen. No generated comp.
First viewport: full-width Dune backdrop, floating charcoal glass navigation, lower-left title and film metadata, honest trailer action, manual three-title selector, and the beginning of a horizontal artwork collection. The film remains the visual focal point.
Signature interaction: manual 700 ms hero crossfade; no automatic rotation. Details enter with a restrained 250 ms translation. Card and button feedback stays below 200 ms. All movement respects reduced-motion settings.
Materials: charcoal #080808 canvas; white #f5f5f7 type; #e50914 action accents; selective blurred controls with specular inset highlights. Artwork stays unobstructed by glass.
Responsive: horizontal swipe rows and floating bottom navigation on mobile; 44 px primary interaction targets; no horizontal page overflow; readable dialogs at 390 px; expanded catalogue at 3440 px.
Function: meaningful availability states; actual open-film playback; persistent per-profile watchlist and progress; no fake trends, authentication, or metrics. Supabase-dependent behavior is clearly gated by configuration.
