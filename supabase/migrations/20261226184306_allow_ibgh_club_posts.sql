-- Keep the existing THS range, membership policies, unique key and notification trigger.
set local lock_timeout = '5s';

alter table public.dogsports_club_posts
  drop constraint dogsports_club_posts_discipline_check,
  add constraint dogsports_club_posts_discipline_check check (
    discipline in (
      'FCI-VK1', 'FCI-VK2', 'FCI-VK3', 'VDH-S-VK', 'VDH-HL', 'VDH-DK',
      'FCI-IBGH1', 'FCI-IBGH2', 'FCI-IBGH3'
    )
  ),
  add constraint dogsports_club_posts_ibgh_total_check check (
    discipline not in ('FCI-IBGH1', 'FCI-IBGH2', 'FCI-IBGH3')
    or total between 0 and 100
  );
