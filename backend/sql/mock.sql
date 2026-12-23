-- =============================================================================
-- LectorKami mock records for development and testing.
-- Run this script after creating the current schema with db.sql.
-- Test accounts scan@test.com, lector01@test.com, lector02@test.com,
-- critico@test.com and admin@test.com all use the password KamiTest123!.
-- =============================================================================

TRUNCATE notifications, reports, audit_log,
    comment_reactions, comments, work_ratings, user_follows,
    chapter_read_progress, user_library,
    chapter_pages, chapters, work_genres, works, genres,
    scan_group_applications, scan_members, scan_groups, scan_roles,
    work_daily_stats,
    user_roles, refresh_tokens, auth_action_tokens, roles, users
RESTART IDENTITY CASCADE;

-- ============================================================================
-- 1. SYSTEM ROLES AND USERS
-- ============================================================================
INSERT INTO roles (name, display_name, description) VALUES
    ('reader',    'Lector',        'Usuario estándar que lee, guarda obras y comenta'),
    ('uploader',  'Uploader',      'Puede crear obras y subir capítulos'),
    ('moderator', 'Moderador',     'Puede revisar reportes, ocultar comentarios y gestionar contenido'),
    ('admin',     'Administrador', 'Control total de la plataforma, usuarios y roles')
ON CONFLICT (name) DO NOTHING;

INSERT INTO users (id, uuid, username, email, hashed_password, is_active, is_verified, email_verified, avatar_url, banner_url)
OVERRIDING SYSTEM VALUE VALUES
    (1, '3F1EBC225197C5CB', 'manuel7xs', 'manuel7xs@gmail.com', '$argon2id$v=19$m=65536,t=3,p=4$PfLZwyoPAv/rl4sDGprmLg$DQiCSysgYFHWdXPCWXUBym9iARCR5yR6mwWOXuQjsKg', true, true, false, 'https://s2.cdnlxd.xyz/avatars/gqjoqnqwzqr3z42t_1787169934547.webp?v=1787169934793', 'https://yumezone.page/assets/images/shop/banner4.webp'),
    (2, '7A4C90E1D28B5F03', 'scanmaster', 'scan@test.com', '$argon2id$v=19$m=65536,t=3,p=4$Xw1Vfo7dy4x0rxoycyhRDg$4H966JyOZHWMbzWyM/tWSSyqyZxEgLKVPSkH+b38/ck', TRUE, FALSE, TRUE, NULL, NULL),
    (3, '9B2E61C4F03A8D17', 'lector01', 'lector01@test.com', '$argon2id$v=19$m=65536,t=3,p=4$Xw1Vfo7dy4x0rxoycyhRDg$4H966JyOZHWMbzWyM/tWSSyqyZxEgLKVPSkH+b38/ck', TRUE, FALSE, TRUE, NULL, NULL),
    (4, 'C58D04A7B16E29F8', 'lector02', 'lector02@test.com', '$argon2id$v=19$m=65536,t=3,p=4$Xw1Vfo7dy4x0rxoycyhRDg$4H966JyOZHWMbzWyM/tWSSyqyZxEgLKVPSkH+b38/ck', TRUE, FALSE, TRUE, NULL, NULL),
    (5, 'E10F73B9A64C82D5', 'critico', 'critico@test.com', '$argon2id$v=19$m=65536,t=3,p=4$Xw1Vfo7dy4x0rxoycyhRDg$4H966JyOZHWMbzWyM/tWSSyqyZxEgLKVPSkH+b38/ck', TRUE, FALSE, TRUE, NULL, NULL),
    (6, '4D92A8F5C30B7E61', 'admin_test', 'admin@test.com', '$argon2id$v=19$m=65536,t=3,p=4$Xw1Vfo7dy4x0rxoycyhRDg$4H966JyOZHWMbzWyM/tWSSyqyZxEgLKVPSkH+b38/ck', TRUE, FALSE, TRUE, NULL, NULL)
ON CONFLICT (id) DO NOTHING;

-- =============================================================================
-- 2. USER AND SCAN ROLE ASSIGNMENTS
-- =============================================================================
INSERT INTO user_roles (user_id, role_id)
SELECT u.id, r.id
FROM (VALUES
    (1, 'admin'),
    (1, 'reader'),
    (2, 'uploader'),
    (2, 'reader'),
    (3, 'reader'),
    (4, 'reader'),
    (5, 'reader'),
    (6, 'admin'),
    (6, 'reader')
) AS v(user_id, role_name)
JOIN roles r ON r.name = v.role_name
JOIN users u ON u.id = v.user_id
ON CONFLICT DO NOTHING;

INSERT INTO scan_roles (name, display_name) VALUES
    ('leader', 'Líder'), ('translator', 'Traductor'), ('cleaner', 'Cleaner'),
    ('typesetter', 'Typesetter'), ('proofreader', 'Corrector'), ('member', 'Miembro')
ON CONFLICT (name) DO NOTHING;

-- =============================================================================
-- 3. SCAN GROUPS
-- =============================================================================
INSERT INTO scan_groups (id, name, slug, description, owner_id, is_verified)
OVERRIDING SYSTEM VALUE VALUES
    (1, 'LectorKami', 'lectorkami', 'Equipo oficial de LectorKami.', 1, TRUE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO scan_members (scan_group_id, user_id, scan_role_id)
SELECT 1, 1, sr.id
FROM scan_roles sr
WHERE sr.name = 'leader'
ON CONFLICT DO NOTHING;

-- =============================================================================
-- 4. GENRES
-- =============================================================================
INSERT INTO genres (name, slug) VALUES
    ('Acción', 'accion'), ('Aventura', 'aventura'), ('Fantasía', 'fantasia'),
    ('Romance', 'romance'), ('Drama', 'drama'), ('Artes Marciales', 'artes-marciales'),
    ('Reencarnación', 'reencarnacion'), ('Isekai', 'isekai'), ('Sistema', 'sistema'),
    ('Horror', 'horror'), ('Misterio', 'misterio'), ('Ciencia Ficción', 'ciencia-ficcion'),
    ('Recuentos de la Vida', 'slice-of-life'), ('Comedia', 'comedia'),
    ('Deportes', 'deportes')
ON CONFLICT (slug) DO NOTHING;

-- =============================================================================
-- 5. WORKS
-- =============================================================================
-- Fechas diferentes permiten probar el orden de los lanzamientos recientes.
INSERT INTO works (
    id, title, slug, synopsis, cover_url, banner_url,
    work_type, status, demographic, author, release_year,
    is_nsfw, is_published, views_count, published_at, created_by
)
OVERRIDING SYSTEM VALUE VALUES
    (1, 'Solo Leveling', 'solo-leveling',
        'En un mundo donde portales conectan la Tierra con mazmorras llenas de monstruos, Sung Jin-Woo es conocido como el cazador más débil de la humanidad. Tras sobrevivir de milagro a una mazmorra doble mortal, despierta un sistema misterioso que le permite subir de nivel sin límites.',
        'obra/manhwa/solo-leveling/portada/cover.webp','obra/manhwa/solo-leveling/portada/banner.webp',
        'manhwa', 'completed', 'shonen', 'Chugong / Dubu (REDICE Studio)', 2018, FALSE, TRUE, 1280,
        NOW() - INTERVAL '2 hours', 1),
    (2, 'Omniscient Reader', 'omniscient-reader',
        'Kim Dokja es el único lector que terminó una extensa novela web apocalíptica durante diez años. Cuando la ficción se vuelve realidad y la humanidad queda atrapada en escenarios mortales, su conocimiento total de la historia es su mayor ventaja para sobrevivir.',
        NULL, NULL,
        'manhwa', 'ongoing', 'shonen', 'Sing Shong / Sleepy-C', 2020, FALSE, TRUE, 970,
        NOW() - INTERVAL '7 hours', 1),
    (3, 'Tower of God', 'tower-of-god',
        'Bam ha pasado toda su vida atrapado bajo una misteriosa torre junto a Rachel, su única compañía. Cuando ella decide entrar para ver las estrellas, Bam abre las puertas de la Torre por su cuenta y deberá superar pruebas mortales en cada piso para reencontrarse con ella.',
        NULL, NULL,
        'manhwa', 'ongoing', 'shonen', 'SIU', 2010, FALSE, TRUE, 760,
        NOW() - INTERVAL '13 hours', 1),
    (4, 'Bastard', 'bastard',
        'Jin Seon es un estudiante tímido y aislado que vive bajo el mismo techo que un asesino en serie: su propio padre. Cuando su padre fija su atención en una nueva compañera de clase, Jin deberá enfrentarse a él para protegerla.',
        NULL, NULL,
        'manhwa', 'completed', 'seinen', 'Carnby Kim / Youngchan Hwang', 2014, FALSE, TRUE, 620,
        NOW() - INTERVAL '2 days', 1),
    (5, 'The Greatest Estate Developer', 'the-greatest-estate-developer',
        'Kim Suho, un estudiante de ingeniería civil, despierta dentro del cuerpo de Lloyd Frontera, un noble perezoso y endeudado en una novela de fantasía. Usando sus conocimientos de construcción y diseño moderno, transforma su territorio mientras intenta evitar su trágico destino.',
        NULL, NULL,
        'manhwa', 'completed', 'shonen', 'BK_Moon / Lee Hyunmin', 2021, FALSE, TRUE, 540,
        NOW() - INTERVAL '4 days', 1),
    (6, 'SSS-Class Revival Hunter', 'sss-class-revival-hunter',
        'Kim Gong-ja vive envidiando a los cazadores de élite de la Torre hasta que obtiene una habilidad única: copiar una habilidad de quien lo mate y retroceder 24 horas en el tiempo tras morir. Armado con esta capacidad, escala la Torre enfrentando tragedias piso por piso.',
        NULL, NULL,
        'manhwa', 'ongoing', 'shonen', 'Sinnoa / Bill K', 2020, FALSE, TRUE, 510,
        NOW() - INTERVAL '6 days', 1),
    (7, 'Blue Lock', 'blue-lock',
        'Tras la eliminación de Japón en el Mundial de 2018, la Asociación Japonesa de Fútbol crea Blue Lock: un centro de entrenamiento radical donde 300 delanteros juveniles compiten entre sí para forjar al delantero más egoísta y decisivo del mundo.',
        NULL, NULL,
        'manga', 'ongoing', 'shonen', 'Muneyuki Kaneshiro / Yusuke Nomura', NULL, FALSE, TRUE, 450,
        NOW() - INTERVAL '8 days', 1),
    (8, 'Lookism', 'lookism',
        'Daniel despierta en un cuerpo diferente y descubre cómo cambian sus oportunidades mientras intenta mantener en secreto su nueva vida.',
        NULL, NULL,
        'webtoon', 'ongoing', NULL, 'Taejun Pak', NULL, FALSE, TRUE, 390,
        NOW() - INTERVAL '9 days', 1),
    (9, 'The Boxer', 'the-boxer',
        'Un joven con reflejos extraordinarios llama la atencion de un entrenador y descubre el mundo del boxeo profesional.',
        NULL, NULL,
        'manhwa', 'completed', NULL, 'JH', NULL, FALSE, TRUE, 340,
        NOW() - INTERVAL '10 days', 1),
    (10, 'Eleceed', 'eleceed',
        'Jiwoo usa sus reflejos y habilidades electricas para ayudar a otros; junto con Kayden, se enfrenta a usuarios con poderes.',
        NULL, NULL,
        'webtoon', 'ongoing', NULL, 'Jeho Son / ZHENA', NULL, FALSE, TRUE, 290,
        NOW() - INTERVAL '11 days', 1),
    (11, 'The Beginning After the End', 'the-beginning-after-the-end',
        'Un rey renace en un mundo de magia y monstruos, donde recibe otra oportunidad para corregir su pasado y proteger a quienes ama.',
        NULL, NULL,
        'webtoon', 'ongoing', NULL, 'TurtleMe / MGK-Story', NULL, FALSE, TRUE, 260,
        NOW() - INTERVAL '12 days', 1),
    (12, 'Attack on Titan', 'attack-on-titan',
        'Eren y sus amigos se unen al cuerpo de exploracion para combatir a los titanes y descubrir el origen de las murallas.',
        NULL, NULL,
        'manga', 'completed', 'shonen', 'Hajime Isayama', 2009, FALSE, TRUE, 230,
        NOW() - INTERVAL '13 days', 1)
ON CONFLICT (id) DO NOTHING;

UPDATE works
SET cover_url = CASE id
        WHEN 1 THEN 'https://picsum.photos/id/1065/400/600'
        WHEN 2 THEN 'https://picsum.photos/id/1035/400/600'
        WHEN 3 THEN 'https://picsum.photos/id/1045/400/600'
        WHEN 4 THEN 'https://picsum.photos/id/1055/400/600'
        ELSE cover_url
    END,
    banner_url = CASE id
        WHEN 1 THEN 'https://picsum.photos/id/1065/1200/400'
        WHEN 2 THEN 'https://picsum.photos/id/1035/1200/400'
        WHEN 3 THEN 'https://picsum.photos/id/1045/1200/400'
        WHEN 4 THEN 'https://picsum.photos/id/1055/1200/400'
        ELSE banner_url
    END,
    views_count = CASE id
        WHEN 1 THEN 1280
        WHEN 2 THEN 970
        WHEN 3 THEN 760
        WHEN 4 THEN 620
        WHEN 5 THEN 540
        WHEN 6 THEN 510
        WHEN 7 THEN 450
        WHEN 8 THEN 390
        WHEN 9 THEN 340
        WHEN 10 THEN 290
        WHEN 11 THEN 260
        WHEN 12 THEN 230
        ELSE views_count
    END
WHERE id BETWEEN 1 AND 12;

-- Metrica diaria historica para probar rankings por dia, semana y mes.
INSERT INTO work_daily_stats (work_id, stat_date, views_count, bookmarks_gained)
SELECT work_id, CURRENT_DATE - days_ago, views_count, 0
FROM (VALUES
    (1, 0, 240), (2, 0, 185), (3, 1, 160), (4, 2, 130),
    (5, 4, 115), (6, 6, 95), (7, 8, 80), (8, 12, 70),
    (9, 16, 55), (10, 22, 45), (11, 27, 35), (12, 29, 25)
) AS daily(work_id, days_ago, views_count)
ON CONFLICT (work_id, stat_date)
DO UPDATE SET views_count = EXCLUDED.views_count;

INSERT INTO work_genres (work_id, genre_id)
SELECT genre_map.work_id, genres.id
FROM (VALUES
    (1, 'Acción'), (1, 'Fantasía'),
    (2, 'Acción'), (2, 'Fantasía'), (2, 'Drama'),
    (3, 'Acción'), (3, 'Fantasía'), (3, 'Aventura'),
    (4, 'Acción'), (4, 'Fantasía'),
    (5, 'Fantasía'), (5, 'Drama'),
    (6, 'Acción'), (6, 'Fantasía'),
    (7, 'Deportes'), (7, 'Drama'),
    (8, 'Drama'), (8, 'Acción'),
    (9, 'Deportes'), (9, 'Drama'),
    (10, 'Acción'), (10, 'Comedia'),
    (11, 'Acción'), (11, 'Fantasía'),
    (12, 'Acción'), (12, 'Drama')
) AS genre_map(work_id, genre_name)
JOIN genres ON genres.name = genre_map.genre_name
ON CONFLICT DO NOTHING;

-- =============================================================================
-- 6. CHAPTERS AND PAGES
-- =============================================================================
INSERT INTO chapters (id, work_id, scan_group_id, uploaded_by, chapter_number, title, is_published, published_at)
OVERRIDING SYSTEM VALUE
SELECT
    ROW_NUMBER() OVER (ORDER BY w.id, c.num)::INT,
    w.id, 1, 1, c.num, c.title, TRUE,
    NOW() - (c.days_ago || ' days')::INTERVAL
FROM works w
CROSS JOIN (VALUES
    (1.0, 'El comienzo', 30),
    (2.0, 'La prueba', 23),
    (3.0, 'Reencuentro', 16)
) AS c(num, title, days_ago)
WHERE w.is_published IS TRUE
ON CONFLICT DO NOTHING;

INSERT INTO chapter_pages (chapter_id, page_number, image_url, width, height)
SELECT
    c.id,
    p.num,
    format('https://picsum.photos/id/%s/800/1200', 1000 + ((c.id * 10 + p.num) % 80)),
    800, 1200
FROM chapters c
CROSS JOIN (VALUES (1),(2),(3),(4),(5)) AS p(num)
ON CONFLICT (chapter_id, page_number) DO NOTHING;

-- =============================================================================
-- 7. LIBRARY AND READING PROGRESS
-- =============================================================================
INSERT INTO user_library (user_id, work_id, status, is_favorite, notify_new_chapters) VALUES
    (3, 1, 'reading', TRUE, TRUE),
    (3, 2, 'reading', TRUE, TRUE),
    (3, 5, 'completed', TRUE, FALSE),
    (4, 4, 'reading', TRUE, TRUE),
    (4, 3, 'on_hold', FALSE, TRUE),
    (5, 5, 'completed', TRUE, FALSE),
    (5, 6, 'reading', TRUE, TRUE)
ON CONFLICT DO NOTHING;

INSERT INTO chapter_read_progress (user_id, work_id, chapter_id, last_page_read, is_completed)
SELECT
    u_id, c.work_id, c.id, last_page, done
FROM (VALUES
    (3, 1, 1.0, 3, FALSE),
    (3, 2, 2.0, 5, TRUE),
    (4, 4, 1.0, 1, FALSE),
    (5, 5, 3.0, 5, TRUE)
) AS p(u_id, work_id, chapter_number, last_page, done)
JOIN chapters c ON c.work_id = p.work_id AND c.chapter_number = p.chapter_number
ON CONFLICT (user_id, chapter_id) DO NOTHING;

-- =============================================================================
-- 8. RATINGS AND COMMENTS
-- =============================================================================
-- Distribuye puntuaciones en tres ventanas para comprobar rankings temporales.
INSERT INTO work_ratings (user_id, work_id, score, updated_at)
SELECT user_id, work_id, score,
    CASE
        WHEN user_id = 3 THEN NOW() - INTERVAL '20 days'
        WHEN user_id = 4 THEN NOW() - INTERVAL '5 days'
        ELSE NOW()
    END
FROM (VALUES
    (3, 1, 9.0), (3, 2, 10.0), (3, 5, 9.5),
    (4, 4, 8.0), (4, 3, 7.5), (4, 6, 9.0),
    (5, 1, 7.0), (5, 2, 8.5), (5, 3, 8.0),
    (5, 5, 10.0), (5, 6, 9.0),
    (3, 7, 9.0), (4, 7, 9.5), (5, 7, 9.0),
    (3, 8, 9.5), (4, 8, 9.0), (5, 8, 9.5),
    (3, 9, 9.5), (4, 9, 10.0), (5, 9, 9.5),
    (3, 10, 9.5), (4, 10, 9.0), (5, 10, 9.5),
    (3, 11, 9.0), (4, 11, 9.5), (5, 11, 9.0),
    (3, 12, 9.5), (4, 12, 9.0), (5, 12, 9.5)
) AS ratings(user_id, work_id, score)
ON CONFLICT DO NOTHING;

INSERT INTO comments (user_id, work_id, content, is_spoiler) VALUES
    (3, 1, 'Este manhwa es oro puro 🔥', FALSE),
    (4, 1, 'No entiendo el hype. Es genérico.', FALSE),
    (5, 1, 'El prota está bien escrito pero decae.', FALSE),
    (3, 5, 'MEJOR MANHWA DEL AÑO.', FALSE),
    (4, 4, 'Me encanta el slow burn 💕', FALSE);

INSERT INTO comments (user_id, work_id, parent_id, content)
SELECT u_id, w_id, p_id, txt
FROM (VALUES
    (4, 1, (SELECT id FROM comments WHERE content LIKE 'Este manhwa es oro puro%' LIMIT 1), 'Pues a mí me atrapó'),
    (5, 1, (SELECT id FROM comments WHERE content LIKE 'El prota está bien%' LIMIT 1), 'Coincido, el 3 remonta'),
    (3, 5, (SELECT id FROM comments WHERE content = 'MEJOR MANHWA DEL AÑO.' LIMIT 1), 'Totalmente de acuerdo')
) AS t(u_id, w_id, p_id, txt)
WHERE p_id IS NOT NULL;

-- =============================================================================
-- 9. NOTIFICATIONS
-- =============================================================================
INSERT INTO notifications (user_id, type, category, title, message, link_url, is_read) VALUES
    (3, 'new_chapter', 'activity', 'Nuevo capítulo', 'Capítulo 3 de Solo Leveling disponible', '/works/solo-leveling/chapters/3', FALSE),
    (3, 'new_chapter', 'activity', 'Nuevo capítulo', 'Capítulo 3 de Omniscient Reader disponible', '/works/omniscient-reader/chapters/6', FALSE),
    (4, 'new_chapter', 'activity', 'Nuevo capítulo', 'Capítulo 3 de Tower of God disponible', '/works/tower-of-god/chapters/9', FALSE),
    (3, 'system', 'system', 'Bienvenido a LectorKami', 'Tu cuenta está lista. Explora el catálogo y personaliza tu perfil.', NULL, FALSE),
    (4, 'report_resolved', 'system', 'Reporte revisado', 'El equipo de moderación revisó tu reporte.', NULL, TRUE);

-- =============================================================================
-- 10. SYNCHRONIZE IDENTITY SEQUENCES
-- =============================================================================
SELECT setval(pg_get_serial_sequence('roles', 'id'), COALESCE((SELECT MAX(id) FROM roles), 1));
SELECT setval(pg_get_serial_sequence('users', 'id'), COALESCE((SELECT MAX(id) FROM users), 1));
SELECT setval(pg_get_serial_sequence('scan_roles', 'id'), COALESCE((SELECT MAX(id) FROM scan_roles), 1));
SELECT setval(pg_get_serial_sequence('scan_groups', 'id'), COALESCE((SELECT MAX(id) FROM scan_groups), 1));
SELECT setval(pg_get_serial_sequence('scan_members', 'id'), COALESCE((SELECT MAX(id) FROM scan_members), 1));
SELECT setval(pg_get_serial_sequence('genres', 'id'), COALESCE((SELECT MAX(id) FROM genres), 1));
SELECT setval(pg_get_serial_sequence('works', 'id'), COALESCE((SELECT MAX(id) FROM works), 1));
SELECT setval(pg_get_serial_sequence('chapters', 'id'), COALESCE((SELECT MAX(id) FROM chapters), 1));
SELECT setval(pg_get_serial_sequence('chapter_pages', 'id'), COALESCE((SELECT MAX(id) FROM chapter_pages), 1));
SELECT setval(pg_get_serial_sequence('comments', 'id'), COALESCE((SELECT MAX(id) FROM comments), 1));
SELECT setval(pg_get_serial_sequence('notifications', 'id'), COALESCE((SELECT MAX(id) FROM notifications), 1));
