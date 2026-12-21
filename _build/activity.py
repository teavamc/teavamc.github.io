"""Download teavamc's public GitHub contribution calendar for the last six months."""
import calendar
import json
import os
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from urllib.request import Request, urlopen

OUT = Path(__file__).resolve().parents[1] / 'shelf' / 'activity.json'
QUERY = """query {
  user(login: "teavamc") {
    contributionsCollection {
      contributionCalendar {
        weeks { contributionDays { date contributionCount contributionLevel } }
      }
    }
  }
}"""
LEVELS = ['NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE', 'FOURTH_QUARTILE']


def snapshot(weeks, end):
    # Include today. Clamp to the last valid day when crossing short months.
    month = (end.month - 7) % 12 + 1
    year = end.year - (end.month <= 6)
    boundary = date(year, month, min(end.day, calendar.monthrange(year, month)[1]))
    first = boundary + timedelta(days=1)
    days = {}
    for week in weeks:
        for item in week['contributionDays']:
            day = date.fromisoformat(item['date'])
            if first <= day <= end:
                count = item['contributionCount']
                level = LEVELS.index(item['contributionLevel'])
                if type(count) is not int or count < 0 or day in days:
                    raise ValueError(f'Invalid GitHub data for {day}')
                days[day] = [count, level]
    # Fail on any gaps so a partial response never replaces a good snapshot.
    values = [days[first + timedelta(days=i)] for i in range((end - boundary).days)]
    return dict(start=first.isoformat(), end=end.isoformat(), days=values)


if __name__ == '__main__':
    req = Request('https://api.github.com/graphql',
                  data=json.dumps({'query': QUERY}).encode(),
                  headers={'Authorization': 'Bearer ' + os.environ['GH_TOKEN'],
                           'Content-Type': 'application/json', 'User-Agent': 'teavamc-site'})
    with urlopen(req, timeout=30) as response:
        payload = json.load(response)
    if payload.get('errors'):
        raise RuntimeError(payload['errors'][0]['message'])
    weeks = payload['data']['user']['contributionsCollection']['contributionCalendar']['weeks']
    data = snapshot(weeks, datetime.now(timezone.utc).date())
    print(data['start'], data['end'], len(data['days']), 'days,',
          sum(d[0] for d in data['days']), 'contributions')
    OUT.write_text(json.dumps(data, separators=(',', ':')) + '\n', encoding='utf-8')
