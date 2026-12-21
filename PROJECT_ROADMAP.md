# KONAKOVA HAIR — план развития

Рабочий план для существующего Telegram Mini App и веб-версии.
Основная ветка: `main`. Рабочая ветка для подготовки изменений: `roadmap/stages-1-5`.

## Правила разработки

- Не переписывать проект с нуля и не создавать параллельные реализации уже существующих функций.
- Перед изменением проверять связанные клиентские и серверные маршруты, схему данных и поведение Telegram Mini App.
- Не менять и не удалять существующие пользовательские данные без отдельной миграции и проверки.
- Не переносить секреты в клиентский код и не добавлять секреты в Git.
- Сохранять текущий визуальный язык проекта; новые компоненты должны использовать общие токены и состояния.
- После каждого логического блока проверять сборку, основные пользовательские сценарии, мобильную и desktop-версии.
- Публиковать только проверенные изменения; после публикации проверять фактическую production-версию.
- Не считать задачу выполненной по одному факту коммита или успешного деплоя.

## Этап 1. Стабильность, безопасность и исправление ошибок

### Область работ
- Проверить все клиентские переходы, кнопки, формы и состояния загрузки/ошибок.
- Проверить создание заявки, загрузку фотографий, доставку заявки и фотографий в Telegram, а также историю заявок клиента.
- Проверить календарь, свободные слоты, отмену и повторное освобождение времени.
- Проверить административные API, проверку Telegram initData, права администратора и валидацию входных данных.
- Проверить защиту загрузок файлов, обработку ошибок Supabase и отсутствие утечек ключей.
- Проверить горизонтальную/вертикальную прокрутку, размеры элементов и адаптивность на мобильных устройствах и ПК.
- Устранить подтверждённые регрессии, не затрагивая несвязанные функции.

### Критерии завершения
- Неавторизованный пользователь не получает доступ к административным API.
- Невалидные и неподдерживаемые данные отклоняются сервером.
- Заявка сохраняется и доставляется целиком; сбой доставки не должен приводить к потере записи в базе.
- Одно и то же время нельзя успешно забронировать дважды.
- Ошибки отображаются понятным сообщением, интерфейс не зависает.
- Основные сценарии проходят проверку в Telegram Mini App и обычном браузере.

## Этап 2. Запись и управление клиентами

### Область работ
- Довести календарь записи до предсказуемого поведения по городам и датам.
- Проверить создание, изменение, подтверждение, отмену и завершение записи.
- Сделать статусы и доступные действия понятными клиенту и мастеру.
- Упорядочить историю посещений и карточку клиента.
- Проверить поиск и фильтрацию заявок, просмотр фото и контакт с клиентом.
- Сохранять связь между заявкой и занятым слотом при всех изменениях статуса.

### Критерии завершения
- Клиент видит только доступное для записи время.
- Занятые и заблокированные интервалы нельзя выбрать.
- При отмене/переносе слот освобождается или назначается корректно.
- История клиента соответствует реальным данным базы.
- Мастер может найти заявку и выполнить нужное действие без неоднозначности.

## Этап 3. Рабочее пространство мастера

### Область работ
- Упорядочить главный экран панели мастера и навигацию по разделам.
- Разделить активные, ожидающие и завершённые записи.
- Считать показатели активных записей только по незавершённым записям.
- Оставить завершённые записи в истории с доступом к деталям.
- Улучшить просмотр фотографий и навигацию между фото.
- Упростить типовые действия с заявками, не дублируя их в нескольких местах.

### Критерии завершения
- Счётчики соответствуют фактическому составу записей.
- Завершённые записи не смешиваются с рабочим списком.
- Основные действия доступны и визуально различимы.
- Фото можно просматривать без выхода из контекста заявки.
- После обновления страницы данные и статусы восстанавливаются из сервера.

## Этап 4. Финансы и аналитика

### Область работ
- Проверить расчёт фактически полученной оплаты по завершённым визитам.
- Проверить фильтры по произвольному периоду и быстрые периоды: день, неделя, месяц, год.
- Согласовать границы периодов с московским временем.
- Проверить средний чек, количество оплаченных визитов и выручку.
- Разделить показатели финансов и общей активности приложения.
- Проверить обработку пустых периодов, некорректных дат и больших выборок.

### Критерии завершения
- Выручка учитывает только реальные суммы, сохранённые при завершении записи.
- Один визит не учитывается повторно.
- Выбранный период применяется ко всем соответствующим показателям.
- Даты и суммы совпадают с данными в базе.
- Пустые периоды показывают нулевые значения, а не ошибки или устаревшие данные.

## Этап 5. Дизайн и удобство использования

### Область работ
- Провести инвентаризацию CSS и устранить конфликтующие/дублирующиеся правила.
- Сформировать единые токены цветов, типографики, размеров, отступов, радиусов и состояний.
- Привести панель мастера к тому же визуальному языку, что и клиентскую часть.
- Исправить размеры кнопок, иконок, нижнего дока и desktop-навигации.
- Устранить переполнения, обрезание текста и проблемы с горизонтальной/вертикальной ориентацией.
- Проверить контраст, фокус клавиатуры, активные/неактивные/disabled/loading-состояния.
- Не заменять существующие компоненты массово без проверки их сценариев.

### Критерии завершения
- Единая визуальная система на всех разделах.
- Нет случайно белых/чёрных кнопок или залитых иконок в активном состоянии.
- Нижний док корректно выглядит на телефонах, боковая навигация — на ПК.
- Нет обрезанного текста, переполнений и неуместно крупных элементов.
- Основные экраны проверены на узком мобильном, обычном мобильном, планшетном и desktop-размерах.

## Исключённый объём

Этап 6 из первоначального плана — новые дополнительные возможности — не входит в текущую разработку. Не добавлять программу лояльности, промокоды, новые маркетинговые механики или другие новые функции в рамках этого плана. Уже существующие функции можно исправлять и поддерживать.

## Порядок выполнения и выпуска

1. Аудит существующей реализации и фиксация воспроизводимых проблем.
2. Исправление одного логически связанного блока.
3. Проверка сборки и сценариев, затронутых изменением.
4. Проверка регрессий в связанных разделах.
5. Коммит в рабочую ветку.
6. После проверки — перенос в основную ветку и публикация.
7. Проверка production-сайта и Telegram Mini App.

Каждая задача закрывается только после проверки результата в опубликованной версии.


## Implementation log — 2026-12-22

### Completed in the working branch (pending review and merge)
- Booking, review, service, and story image uploads now validate raster file signatures rather than trusting MIME alone; SVG and mismatched payloads are rejected.
- iPhone HEIC/HEIF and AVIF image signatures are supported for photo uploads; image size is capped at 8 MB on photo routes.
- Manually created time slots are checked against accepted appointments as well as existing slots and calendar blocks.
- Schedule-template generation checks accepted appointment overlaps within the target date range.
- The master workspace counts accepted bookings separately from new/reviewing requests; completed visits remain in the history list.
- Rescheduling an accepted booking clears its former slot association and releases the previous reserved slot.
- Schedule updates are guarded against concurrent status changes, database overlap conflicts, and other pending requests' reserved slots.
- Admin request, finance, analytics, and rating queries use bounded pagination instead of silently stopping at the first PostgREST page.
- Telegram request photos are sent only after the request message itself is delivered, preventing photo-only bot notifications. Long request messages are split into Telegram-safe chunks.
- Analytics and finance date filters validate actual calendar dates, including the end date when the start date is omitted.

### Applied to the live Supabase project and recorded as migrations in this branch
- Hardened the loyalty-card trigger function's `search_path`.
- Added an index for the loyalty member tier foreign key.
- Added database exclusion constraints to prevent overlapping slots and overlapping accepted appointments.
- Updated private and public Storage bucket MIME allowlists for the supported image formats.
- Verified both exclusion constraints are validated and the tier index exists.
- Security review: the mutable-search-path warning was cleared. The remaining `rls_enabled_no_policy` notices are intentional for this server-only access model; the `anon` and `authenticated` roles have no SELECT or INSERT privilege on the public application tables. The backend uses the server-side service-role key and validates Telegram init data before private routes.

### Still required before calling the stages complete
- Complete end-to-end testing in the Telegram Mini App and ordinary browser, including real Telegram notification delivery and photo viewing.
- Review all status transitions, cancellation, rescheduling, loyalty visit counting, and payment calculations against live test scenarios.
- Test finance and analytics for short and long custom date ranges and verify displayed totals against database queries.
- Consolidate the active stylesheet incrementally. Shared neutral design tokens are now established in the active stylesheet; the current CSS audit is in `DESIGN_AUDIT.md`. No mass CSS rewrite has been made.
- Verify desktop and mobile layouts at the documented viewport sizes, then merge and publish only after CI and production smoke checks pass.
