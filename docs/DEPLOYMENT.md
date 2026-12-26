# GitHub Pages

Сборка не требует секретов. Дневник хранится на устройстве. Не выкладывайте рядом с dist резервные копии, настройки и отчёты тестов.

1. В Settings → Actions → General разрешите GitHub Actions для репозитория.
2. В Settings → Pages → Build and deployment задайте Source → GitHub Actions.
3. В Settings → Secrets and variables → Actions → Variables добавьте переменную репозитория `PRIME_PAGES` со значением `true`.
4. После проверки и слияния в main откройте Actions → PRIME. Можно повторно запустить Run workflow на main. Проверьте задания verify и deploy, при необходимости подтвердите окружение github-pages.
5. Откройте адрес из deploy и проверьте установку, перезапуск с отключённой сетью и восстановление тестовой копии.

Конфигурация `.github/workflows/prime.yml` выдаёт права pages: write и id-token: write только заданию публикации. В Pull Request запускаются проверки и подготовка артефакта. Публикация из ветки разработки выключена. [Инструкция GitHub](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages).

Если Pages недоступен, выполните `npm ci` и `npm run build`. Разместите содержимое dist на доверенном статическом HTTPS-хостинге в одном каталоге. Убедитесь, что sw.js отдается как JavaScript, а адрес каталога заканчивается на косую черту. Для переноса между адресами используйте экспорт и импорт JSON.

Для отката опубликуйте проверенную предыдущую сборку, совместимую с текущей схемой данных. Не очищайте хранилище при обновлении.
