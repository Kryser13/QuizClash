-- Data for local Supabase and tests only. Never pass this seed to a production
-- migration or a remote reset. These fixtures are active solely to play locally.
insert into public.questions (
  id, category, difficulty, format, prompt, options, correct_option, explanation,
  source_url, editorial_status
) values
(
  'local-sci-01', 'sciences', 'easy', 'mcq', 'Quelle est la formule chimique de l’eau ?',
  array['CO₂', 'H₂O', 'O₂', 'NaCl'], 1, 'Une molécule d’eau contient deux atomes d’hydrogène et un atome d’oxygène.',
  'https://pubchem.ncbi.nlm.nih.gov/compound/Water', 'validated'
),
(
  'local-sci-02', 'sciences', 'easy', 'mcq', 'Quel type d’astre est le Soleil ?',
  array['Une planète', 'Un satellite naturel', 'Une comète', 'Une étoile'], 3, 'Le Soleil est l’étoile de notre système solaire.',
  'https://science.nasa.gov/sun/facts/', 'validated'
),
(
  'local-sci-03', 'sciences', 'easy', 'mcq', 'Quel est le nom du satellite naturel de la Terre ?',
  array['La Lune', 'Titan', 'Europe', 'Phobos'], 0, 'La Lune est le seul satellite naturel permanent de la Terre.',
  'https://science.nasa.gov/moon/facts/', 'validated'
),
(
  'local-sci-04', 'sciences', 'medium', 'mcq', 'Quelle planète doit sa couleur rouge à des oxydes de fer à sa surface ?',
  array['Mercure', 'Vénus', 'Mars', 'Neptune'], 2, 'Les oxydes de fer de la poussière martienne donnent à Mars sa teinte rouge.',
  'https://science.nasa.gov/mars/facts/', 'validated'
),
(
  'local-sci-05', 'sciences', 'medium', 'mcq', 'Quel gaz est le plus abondant dans l’air sec de l’atmosphère terrestre ?',
  array['Dioxygène', 'Diazote', 'Argon', 'Dioxyde de carbone'], 1, 'Le diazote représente environ 78 % de l’air sec.',
  'https://www.noaa.gov/jetstream/atmosphere', 'validated'
),
(
  'local-sci-06', 'sciences', 'medium', 'mcq', 'Quelle est l’unité SI d’intensité du courant électrique ?',
  array['Le volt', 'Le watt', 'Le coulomb', 'L’ampère'], 3, 'L’ampère, de symbole A, mesure l’intensité du courant.',
  'https://www.bipm.org/fr/measurement-units/si-base-units', 'validated'
),
(
  'local-sci-07', 'sciences', 'medium', 'mcq', 'Quel élément porte le symbole chimique Fe ?',
  array['Le fluor', 'Le francium', 'Le fer', 'Le fermium'], 2, 'Le fer, de numéro atomique 26, porte le symbole Fe.',
  'https://iupac.org/what-we-do/periodic-table-of-elements/', 'validated'
),
(
  'local-sci-08', 'sciences', 'hard', 'mcq', 'Quelle est la valeur exacte de la vitesse de la lumière dans le vide ?',
  array['299 792 458 m/s', '300 000 000 m/s', '299 792 m/s', '3 000 000 m/s'], 0, 'Le Système international fixe exactement cette vitesse à 299 792 458 mètres par seconde.',
  'https://www.bipm.org/fr/measurement-units/defining-constants', 'validated'
),
(
  'local-sci-09', 'sciences', 'hard', 'mcq', 'Autour de quelle planète orbite Encelade ?',
  array['Jupiter', 'Uranus', 'Neptune', 'Saturne'], 3, 'Encelade est une lune glacée de Saturne étudiée par la mission Cassini.',
  'https://science.nasa.gov/saturn/moons/enceladus/', 'validated'
),
(
  'local-sci-10', 'sciences', 'hard', 'mcq', 'Quel nombre définit le numéro atomique d’un élément ?',
  array['Le nombre de neutrons', 'Le nombre de protons', 'Le nombre total de nucléons', 'Le nombre de couches électroniques'], 1, 'Deux noyaux du même élément ont le même nombre de protons, même si leurs nombres de neutrons diffèrent.',
  'https://goldbook.iupac.org/terms/view/A00586', 'validated'
),
(
  'local-geo-01', 'geographie', 'easy', 'mcq', 'Quelle est la capitale de la France ?',
  array['Lyon', 'Marseille', 'Paris', 'Bordeaux'], 2, 'Paris est la capitale de la France.',
  'https://european-union.europa.eu/principles-countries-history/eu-countries/france_fr', 'validated'
),
(
  'local-geo-02', 'geographie', 'easy', 'mcq', 'Sur quel continent se trouve le Sahara ?',
  array['Afrique', 'Asie', 'Europe', 'Océanie'], 0, 'Le Sahara s’étend dans le nord du continent africain.',
  'https://education.nationalgeographic.org/resource/sahara/', 'validated'
),
(
  'local-geo-03', 'geographie', 'easy', 'mcq', 'Quel océan couvre la plus grande surface ?',
  array['Arctique', 'Indien', 'Atlantique', 'Pacifique'], 3, 'Le Pacifique est le plus vaste des océans.',
  'https://oceanservice.noaa.gov/facts/biggestocean.html', 'validated'
),
(
  'local-geo-04', 'geographie', 'medium', 'mcq', 'Quelle est la capitale fédérale du Canada ?',
  array['Montréal', 'Ottawa', 'Vancouver', 'Toronto'], 1, 'Ottawa accueille le Parlement canadien.',
  'https://www.canada.ca/fr/patrimoine-canadien/services/capitale-canada.html', 'validated'
),
(
  'local-geo-05', 'geographie', 'medium', 'mcq', 'Où se trouve la cordillère des Andes ?',
  array['Europe', 'Asie', 'Amérique du Sud', 'Amérique du Nord'], 2, 'Les Andes longent la façade occidentale du continent sud-américain.',
  'https://education.nationalgeographic.org/resource/andes-mountains/', 'validated'
),
(
  'local-geo-06', 'geographie', 'medium', 'mcq', 'Quelle est la plus grande île de l’archipel japonais ?',
  array['Honshū', 'Hokkaidō', 'Kyūshū', 'Shikoku'], 0, 'Honshū est la plus grande île du Japon et abrite notamment Tokyo.',
  'https://web-japan.org/factsheet/en/pdf/02Geography.pdf', 'validated'
),
(
  'local-geo-07', 'geographie', 'medium', 'mcq', 'Quelle est la capitale de la Nouvelle-Zélande ?',
  array['Auckland', 'Queenstown', 'Christchurch', 'Wellington'], 3, 'Wellington est la capitale du pays depuis 1865.',
  'https://nzhistory.govt.nz/politics/capital-city', 'validated'
),
(
  'local-geo-08', 'geographie', 'hard', 'mcq', 'Quel pays entoure entièrement le Lesotho ?',
  array['Le Botswana', 'L’Afrique du Sud', 'Le Mozambique', 'La Namibie'], 1, 'Le Lesotho est une enclave au sein du territoire sud-africain.',
  'https://www.britannica.com/place/Lesotho', 'validated'
),
(
  'local-geo-09', 'geographie', 'hard', 'mcq', 'Quel détroit relie la mer Noire à la mer de Marmara ?',
  array['Le Bosphore', 'Gibraltar', 'Béring', 'Les Dardanelles'], 0, 'Le Bosphore traverse Istanbul et relie la mer Noire à la mer de Marmara.',
  'https://www.britannica.com/place/Bosporus', 'validated'
),
(
  'local-geo-10', 'geographie', 'hard', 'mcq', 'Quel pays membre de l’Union européenne a Riga pour capitale ?',
  array['Estonie', 'Lituanie', 'Lettonie', 'Slovaquie'], 2, 'Riga est la capitale de la Lettonie.',
  'https://european-union.europa.eu/principles-countries-history/eu-countries/latvia_fr', 'validated'
),
(
  'local-his-01', 'histoire', 'easy', 'mcq', 'En quelle année a eu lieu la prise de la Bastille ?',
  array['1789', '1799', '1815', '1848'], 0, 'La prise de la Bastille a eu lieu le 14 juillet 1789.',
  'https://www.elysee.fr/la-presidence/le-14-juillet', 'validated'
),
(
  'local-his-02', 'histoire', 'easy', 'mcq', 'Quelle mission a conduit les premiers humains à marcher sur la Lune ?',
  array['Apollo 8', 'Gemini 4', 'Apollo 11', 'Voyager 1'], 2, 'Neil Armstrong et Buzz Aldrin ont marché sur la Lune lors d’Apollo 11 en juillet 1969.',
  'https://www.nasa.gov/mission/apollo-11/', 'validated'
),
(
  'local-his-03', 'histoire', 'easy', 'mcq', 'En quelle année le mur de Berlin est-il tombé ?',
  array['1961', '1975', '1993', '1989'], 3, 'L’ouverture des points de passage du mur a eu lieu le 9 novembre 1989.',
  'https://www.berlin.de/mauer/en/history/', 'validated'
),
(
  'local-his-04', 'histoire', 'medium', 'mcq', 'Quel traité a institué l’Union européenne ?',
  array['Le traité de Rome', 'Le traité de Maastricht', 'Le traité de Nice', 'Le traité de Lisbonne'], 1, 'Signé en 1992, le traité de Maastricht est entré en vigueur en 1993.',
  'https://european-union.europa.eu/principles-countries-history/principles-and-values/founding-agreements_fr', 'validated'
),
(
  'local-his-05', 'histoire', 'medium', 'mcq', 'En quelle année la Constitution française de la Ve République a-t-elle été promulguée ?',
  array['1946', '1962', '1958', '1968'], 2, 'La Constitution actuelle a été promulguée le 4 octobre 1958.',
  'https://www.conseil-constitutionnel.fr/le-bloc-de-constitutionnalite/texte-integral-de-la-constitution-du-4-octobre-1958-en-vigueur', 'validated'
),
(
  'local-his-06', 'histoire', 'medium', 'mcq', 'Qui est devenu le premier humain à voyager dans l’espace en 1961 ?',
  array['Youri Gagarine', 'Alan Shepard', 'John Glenn', 'Alexeï Leonov'], 0, 'Youri Gagarine a accompli un vol orbital à bord de Vostok 1 le 12 avril 1961.',
  'https://www.un.org/fr/observances/human-spaceflight-day', 'validated'
),
(
  'local-his-07', 'histoire', 'medium', 'mcq', 'En quelle année la Charte des Nations Unies est-elle entrée en vigueur ?',
  array['1919', '1944', '1949', '1945'], 3, 'La Charte des Nations Unies est entrée en vigueur le 24 octobre 1945.',
  'https://www.un.org/fr/about-us/un-charter', 'validated'
),
(
  'local-his-08', 'histoire', 'hard', 'mcq', 'Quel roi d’Angleterre a scellé la Magna Carta en 1215 ?',
  array['Henri II', 'Jean sans Terre', 'Richard Ier', 'Henri III'], 1, 'Jean sans Terre a accepté la Magna Carta à Runnymede en juin 1215.',
  'https://www.nationalarchives.gov.uk/education/resources/magna-carta/', 'validated'
),
(
  'local-his-09', 'histoire', 'hard', 'mcq', 'Dans quelle ville les premiers Jeux olympiques modernes ont-ils eu lieu, en 1896 ?',
  array['Paris', 'Londres', 'Athènes', 'Rome'], 2, 'Athènes a accueilli les premiers Jeux olympiques de l’ère moderne.',
  'https://www.olympics.com/fr/olympic-games/athens-1896', 'validated'
),
(
  'local-his-10', 'histoire', 'hard', 'mcq', 'Quel événement spatial de 1957 a précédé le vol orbital de Youri Gagarine ?',
  array['Le lancement de Spoutnik 1', 'Le premier alunissage habité', 'Le lancement de Voyager 1', 'Le premier vol de la navette spatiale'], 0, 'Spoutnik 1 est devenu le premier satellite artificiel de la Terre en octobre 1957.',
  'https://www.nasa.gov/history/sputnik-and-the-dawn-of-the-space-age/', 'validated'
)
on conflict (id) do nothing;

insert into public.questions (
  id, category, difficulty, format, prompt, correct_value, tolerance, explanation,
  source_url, editorial_status
) values
(
  'local-est-01', 'sciences', 'medium', 'estimate', 'À combien de kilomètres du Soleil se trouve la Terre en moyenne, à un million près ?',
  150000000, 25000000, 'La distance moyenne est d’environ 150 millions de kilomètres.',
  'https://science.nasa.gov/earth/facts/', 'validated'
),
(
  'local-est-02', 'histoire', 'easy', 'estimate', 'En quelle année a été lancée la mission Apollo 13 ?',
  1970, 15, 'Apollo 13 a décollé le 11 avril 1970.',
  'https://www.nasa.gov/mission/apollo-13/', 'validated'
),
(
  'local-est-03', 'sciences', 'hard', 'estimate', 'Quel est le diamètre moyen de la Lune, en kilomètres, arrondi à la dizaine ?',
  3470, 750, 'Le rayon moyen de la Lune est d’environ 1 737 kilomètres, soit un diamètre proche de 3 474 kilomètres.',
  'https://science.nasa.gov/moon/facts/', 'validated'
)
on conflict (id) do nothing;

insert into public.questions (
  id, category, difficulty, format, prompt, correct_boolean, explanation, source_url, editorial_status
) values
(
  'local-rap-01', 'sciences', 'easy', 'rapid', 'La Terre tourne autour du Soleil.',
  true, 'La Terre parcourt une orbite autour du Soleil en environ 365 jours.',
  'https://science.nasa.gov/earth/facts/', 'validated'
),
(
  'local-rap-02', 'geographie', 'medium', 'rapid', 'Vienne est la capitale de la Belgique.',
  false, 'Bruxelles est la capitale de la Belgique. Vienne est la capitale de l’Autriche.',
  'https://european-union.europa.eu/principles-countries-history/eu-countries/belgium_fr', 'validated'
),
(
  'local-rap-03', 'histoire', 'medium', 'rapid', 'L’euro a commencé à circuler sous forme de billets et de pièces en janvier 2002.',
  true, 'Les billets et les pièces en euros ont été mis en circulation le 1er janvier 2002.',
  'https://www.ecb.europa.eu/euro/intro/html/index.fr.html', 'validated'
)
on conflict (id) do nothing;
