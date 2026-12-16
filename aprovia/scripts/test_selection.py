import unittest
from lxml import html
from update import selection_fields


class TestSelection(unittest.TestCase):
    def parse(self, text):
        return selection_fields(html.fromstring(
            '<article><div itemprop="articleBody">'+text+'</div></article>'))

    def test_fields(self):
        data = self.parse('<p>Cargos:</p><ul><li>Analista (2 vagas)</li>'
                          '<li>Auxiliar (cadastro reserva)</li></ul>'
                          '<p>Prova objetiva em 4 de março de 2027.</p>')
        self.assertEqual(data['jobOptions'], ['Analista','Auxiliar'])
        self.assertEqual(data['objectiveDate'], '2027-03-04')

    def test_uncertain(self):
        for line in ['Inscrições até 1 de maio de 2027',
                     'Prova objetiva em 3 e 4 de abril de 2027',
                     'Prova objetiva suspensa em 4 de abril de 2027',
                     'Prova objetiva em 31 de fevereiro de 2027']:
            self.assertNotIn('objectiveDate', self.parse('<p>'+line+'</p>'))


if __name__ == '__main__':
    unittest.main()
