<?php

require __DIR__ . '/../app/Services/NewTrafficPeriod.php';

use App\Services\NewTrafficPeriod;

function calculate(string $now, string $expires, int $method = 0, int $used = 90, int $hold = 0): array
{
    $zone = new DateTimeZone('Asia/Shanghai');
    return NewTrafficPeriod::preview(true, false, $method, $used, 100, (new DateTimeImmutable($expires, $zone))->getTimestamp(), $hold, new DateTimeImmutable($now, $zone));
}
function check($condition, string $message): void
{
    if (!$condition) throw new RuntimeException($message);
}

$normal = calculate('2027-01-31 12:00:00', '2027-03-01');
check($normal['eligible'] && $normal['deduct_seconds'] === 12 * 3600, '28-day February qualifies at exactly 90% and only deducts the time to February');
check($normal['hold_until'] === (new DateTimeImmutable('2027-02-28', new DateTimeZone('Asia/Shanghai')))->getTimestamp(), 'protection must end at midnight on its calculated date');
check(!calculate('2027-02-01', '2027-03-01')['eligible'], 'only the current period cannot be used twice');
check(!calculate('2027-01-31 12:00:00', '2027-03-01', 0, 89)['eligible'], '89 percent is not eligible');
check(calculate('2028-01-31 12:00:00', '2028-03-01')['eligible'], 'leap February qualifies');
check(calculate('2027-02-27 12:00:00', '2027-04-30', 1)['new_expires_at'] === strtotime('2027-04-27 12:00:00 Asia/Shanghai'), 'monthly advance must reanchor to the operation day');
check(calculate('2027-02-27 12:00:00', '2028-02-29', 4)['deduct_seconds'] === 12 * 3600, 'February 29 annual anchor must clamp to February 28');
$held = calculate('2027-02-01 12:00:00', '2027-03-01', 0, 90, $normal['hold_until']);
check(!$held['eligible'], 'an already advanced period cannot consume its original boundary again');
check(calculate('2027-01-31', '2027-03-01', 2)['reason'] === 'NEW_PERIOD_NOT_ALLOWED', 'non-resetting plans are excluded');
$shorterFollowingMonth = calculate('2027-03-01 01:00:00', '2027-05-01');
check($shorterFollowingMonth['hold_until'] > $shorterFollowingMonth['reset_at'], 'original boundary must be skipped even when the following month is shorter');
$zone = new DateTimeZone('Asia/Shanghai');
$oldHold = (new DateTimeImmutable('2027-01-03 20:23:23', $zone))->getTimestamp();
$again = calculate('2026-12-06 19:28:00', '2027-02-03 23:25:32', 1, 100, $oldHold);
$withoutHold = calculate('2026-12-06 19:28:00', '2027-02-03 23:25:32', 1, 100);
check($again['eligible'] && $again === $withoutHold, 'existing automatic-reset hold must not block another funded manual advance');
check($again['new_expires_at'] < $again['current_expires_at'] && $again['hold_until'] !== $oldHold, 'another advance must deduct duration and replace the hold');
check(!calculate('2026-12-06 19:28:00', '2027-02-03 23:25:32', 1, 0, $oldHold)['eligible'], 'freshly reset usage cannot immediately claim another allowance');
check(!calculate('2026-12-06 19:28:00', '2027-01-03 23:25:32', 1, 100, $oldHold)['eligible'], 'insufficient remaining duration must still be rejected');
$autoReset = NewTrafficPeriod::nextResetAt(new DateTimeImmutable('2026-12-06 19:28:00', $zone),
    (new DateTimeImmutable('2027-04-03 23:25:32', $zone))->getTimestamp(), 1, $oldHold);
check($autoReset === (new DateTimeImmutable('2027-01-03', $zone))->getTimestamp(), 'monthly expiry resets must ignore obsolete holds');
foreach ([$normal, $shorterFollowingMonth] as $preview) {
    check((new DateTimeImmutable('@' . $preview['hold_until']))->setTimezone($zone)->format('H:i:s') === '00:00:00', 'protection must always use midnight');
    check($preview['hold_until'] > $preview['reset_at'], 'consumed original boundary must remain protected');
}
$evening = calculate('2027-01-04 20:00:00', '2027-06-04 20:00:00', 1);
check($evening['hold_until'] === null, 'monthly expiry advance must clear protection');
$nearBoundary = calculate('2027-01-03 20:00:00', '2027-06-04 20:00:00', 1);
$resumed = NewTrafficPeriod::nextResetAt(new DateTimeImmutable('2027-02-02 12:00:00', $zone), $nearBoundary['new_expires_at'], 1, (int)$nearBoundary['hold_until']);
check($resumed === (new DateTimeImmutable('2027-02-03', $zone))->getTimestamp(), 'automatic reset must follow the new expiry day');
$example = calculate('2026-02-10 15:00:00', '2027-02-03 15:00:00', 1);
check($example['new_expires_at'] === strtotime('2027-01-10 15:00:00 Asia/Shanghai'), 'first natural-month example differs');
$repeat = calculate('2026-02-20 15:00:00', '2027-01-10 15:00:00', 1);
check($repeat['new_expires_at'] === strtotime('2026-12-20 15:00:00 Asia/Shanghai'), 'consecutive natural-month example differs');
echo "Natural calendar, 90% eligibility, leap dates and early reset hold passed\n";
