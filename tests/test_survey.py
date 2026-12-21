import unittest
from scripts.survey import extract


class SurveyExtract(unittest.TestCase):
    names = {'Junco hyemalis': 'Dark-eyed Junco'}
    row = {
        'species': 'Dark-eyed Junco (all forms)', 'Species_ID_en': 'DEJU',
        'region_en': 'Canada', 'region_type_en': 'country', 'trend_period_en': 'Short-term',
        'trend_tendence_q_0.025': '-1', 'trend_tendence': '0', 'trend_tendence_q_0.975': '1',
        'n_site': '1', 'from_de': '2014', 'to_a': '2024', 'reliability_en': 'Low',
    }

    def test_geographic_filter(self):
        other = dict(self.row, region_en='California', region_type_en='prov_state')
        bird = extract([other, self.row], self.names)['Junco hyemalis']
        self.assertEqual(list(bird['regions']), ['Canada'])
        self.assertEqual(bird['regions']['Canada']['Short-term']['rates'], [-1, 0, 1])

    def test_rejects_ambiguous_identity_and_bad_estimates(self):
        for rows in ([], [self.row, self.row], [dict(self.row, trend_tendence='4')],
                     [dict(self.row, trend_tendence='NaN')], [dict(self.row, n_site='0')]):
            with self.assertRaises(ValueError):
                extract(rows, self.names)
