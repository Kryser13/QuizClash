-- Local-only rapid fixtures. Together with local-questions.sql this fills a
-- 15-statement rapid round. Do not apply this seed to a production database.
insert into public.questions (
  id, category, difficulty, format, prompt, correct_boolean, explanation,
  source_url, editorial_status
) values
(
  'local-duel-rap-01', 'sciences', 'easy', 'rapid', 'Mercure tourne autour du Soleil en moins de 100 jours terrestres.',
  true, 'Mercure accomplit son orbite en environ 88 jours terrestres.',
  'https://science.nasa.gov/mercury/facts/', 'validated'
),
(
  'local-duel-rap-02', 'sciences', 'medium', 'rapid', 'Vénus est la planète la plus chaude du Système solaire.',
  true, 'L’épaisse atmosphère de Vénus retient la chaleur par effet de serre.',
  'https://science.nasa.gov/venus/facts/', 'validated'
),
(
  'local-duel-rap-03', 'sciences', 'medium', 'rapid', 'Mars ne possède qu’une seule lune.',
  false, 'Mars possède deux lunes, Phobos et Déimos.',
  'https://science.nasa.gov/mars/facts/', 'validated'
),
(
  'local-duel-rap-04', 'sciences', 'hard', 'rapid', 'Une année sur Neptune dure moins de 100 ans terrestres.',
  false, 'Neptune met environ 165 ans terrestres à faire le tour du Soleil.',
  'https://science.nasa.gov/neptune/facts/', 'validated'
),
(
  'local-duel-rap-05', 'sciences', 'easy', 'rapid', 'Le clair de lune provient de la lumière du Soleil réfléchie par la Lune.',
  true, 'La Lune réfléchit une partie de la lumière solaire vers la Terre.',
  'https://science.nasa.gov/moon/facts/', 'validated'
),
(
  'local-duel-rap-06', 'sciences', 'hard', 'rapid', 'Le kelvin est l’unité SI de température thermodynamique.',
  true, 'Le Système international utilise le kelvin, de symbole K, pour la température thermodynamique.',
  'https://www.bipm.org/fr/measurement-units/si-base-units', 'validated'
),
(
  'local-duel-rap-07', 'sciences', 'medium', 'rapid', 'Le joule est l’unité SI de puissance.',
  false, 'Le joule mesure l’énergie. Le watt mesure la puissance.',
  'https://www.bipm.org/fr/publications/si-brochure', 'validated'
),
(
  'local-duel-rap-08', 'geographie', 'easy', 'rapid', 'Lisbonne est la capitale du Portugal.',
  true, 'Lisbonne est la capitale du Portugal.',
  'https://european-union.europa.eu/principles-countries-history/eu-countries/portugal_fr', 'validated'
),
(
  'local-duel-rap-09', 'geographie', 'easy', 'rapid', 'Oslo est la capitale de la Suède.',
  false, 'La capitale de la Suède est Stockholm.',
  'https://european-union.europa.eu/principles-countries-history/eu-countries/sweden_fr', 'validated'
),
(
  'local-duel-rap-10', 'geographie', 'medium', 'rapid', 'Malte est membre de l’Union européenne.',
  true, 'Malte a rejoint l’Union européenne en 2004.',
  'https://european-union.europa.eu/principles-countries-history/eu-countries/malta_fr', 'validated'
),
(
  'local-duel-rap-11', 'geographie', 'hard', 'rapid', 'Bratislava est la capitale de la Slovénie.',
  false, 'La capitale de la Slovénie est Ljubljana.',
  'https://european-union.europa.eu/principles-countries-history/eu-countries/slovenia_fr', 'validated'
),
(
  'local-duel-rap-12', 'sport', 'easy', 'rapid', 'Le symbole olympique comporte six anneaux.',
  false, 'Le symbole olympique est formé de cinq anneaux entrelacés.',
  'https://www.olympics.com/ioc/olympic-rings', 'validated'
)
on conflict (id) do nothing;
