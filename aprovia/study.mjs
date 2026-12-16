export const lessons = {
  3: [
    "Conectivos",
    "Uma conjunção P e Q exige as duas condições. A disjunção inclusiva P ou Q permite ambas. Na condicional P → Q só há falha quando P ocorre e Q não. A bicondicional exige valores iguais.",
    "Se chove, levo guarda-chuva. Sair com guarda-chuva em dia seco não viola a regra.",
    "P → Q equivale a ¬P ou Q. Não confunda com a recíproca Q → P.",
  ],
  4: [
    "Negação",
    "Negar uma frase é inverter seu valor em todas as situações. Nas leis de De Morgan, troque e por ou e negue cada parcela, ou troque ou por e. Para negar uma condicional, descreva precisamente o único caso que a torna falsa.",
    "Negar “se o pedido chegou, foi registrado” dá “o pedido chegou e não foi registrado”.",
    "¬(P → Q) = P e ¬Q. Negar só o consequente e manter a seta é um erro.",
  ],
  8: [
    "Progressões",
    "Na progressão aritmética, some a razão a cada passo. Na geométrica, multiplique pelo mesmo fator. Do primeiro ao enésimo termo há n − 1 passos.",
    "Na sequência 4, 7, 10, a razão é 3. O décimo termo é 4 + 9 × 3 = 31.",
    "PA → a₁ + (n − 1)r. PG → a₁ × qⁿ⁻¹. Conte os intervalos.",
  ],
  10: [
    "Porcentagem",
    "A taxa expressa uma fração de denominador 100. Identifique a base antes de multiplicar. Para aumentos sucessivos multiplique os fatores, pois a base muda.",
    "20% de 150 são 30. Após aumento de 20% e desconto de 20%, sobram 150 × 1,2 × 0,8 = 144.",
    "Base → taxa decimal → parcela. A parcela é diferente do saldo.",
  ],
  13: [
    "Médias",
    "A média simples distribui o total em partes iguais. Se cada valor representa várias observações, multiplique-o pelo peso e divida a soma dos produtos pela soma dos pesos.",
    "Notas 6 e 9 com pesos 1 e 2 dão (6 + 18) ÷ 3 = 8.",
    "Valores → produtos → soma ÷ total de pesos. A média fica entre os extremos para pesos positivos.",
  ],
};
export const logic = (i) => "Raciocínio Lógico • " + i;
export function bank() {
  const items = [];
  function add(i, prompt, choices, solution) {
    const k = (items.length * 3) % 5;
    choices.unshift(...choices.splice(5 - k));
    items.push({
      topic: logic(i),
      prompt,
      choices: choices.map(String),
      key: k,
      solution,
      why: choices.map((v, j) =>
        j === k ? solution : v + " não corresponde ao resultado. " + solution,
      ),
      source: "Anexo III · " + lessons[i][0],
      type: "Inédita · IA",
    });
  }
  add(
    3,
    "Quando P → Q é falsa?",
    [
      "P verdadeira e Q falsa",
      "Ambas falsas",
      "Ambas verdadeiras",
      "Só Q verdadeira",
      "Sempre que P é falsa",
    ],
    lessons[3][3],
  );
  add(
    4,
    "Qual é a negação de “Ana lê e Bia escreve”?",
    [
      "Ana não lê ou Bia não escreve",
      "Nenhuma das duas faz sua atividade",
      "Ana lê ou Bia escreve",
      "Ana não lê e Bia escreve",
      "Ana lê e Bia não escreve",
    ],
    "Basta que uma das duas atividades não ocorra. Exigir uma combinação específica exclui casos válidos.",
  );
  for (let i = 1; i <= 5; i++) {
    const base = 100 + 20 * i,
      r = i + 1,
      a = base / 5,
      b = 4 + 2 * r;
    add(
      10,
      "Dos " +
        base +
        " processos recebidos, 20% foram revistos. Quantos foram revistos?",
      [a, base - a, a / 2, a * 2, base + a],
      base + " × 20 ÷ 100 = " + a + ".",
    );
    add(
      8,
      "Em uma PA de primeiro termo 4 e razão " + r + ", qual é o sexto termo?",
      [4 + 5 * r, 4 + 6 * r, 4 + 3 * r, 4 + 4 * r, 6 * r + 5],
      "São cinco intervalos. Logo 4 + 5 × " + r + " = " + (4 + 5 * r) + ".",
    );
    add(
      13,
      "Dois setores atenderam 4 e " +
        b +
        " pessoas. Qual foi a média por setor?",
      [4 + r, b, b + 4, r, 5 + r],
      "Some as duas contagens e divida por dois. (4 + " +
        b +
        ") ÷ 2 = " +
        (4 + r) +
        ".",
    );
  }
  return items;
}
export function full(role, items) {
  return role.subjects.flatMap((s) => {
    const group = items.filter((q) => q.topic.startsWith(s.name + " • "));
    if (group.length < s.n)
      throw Error(
        s.name +
          " precisa de " +
          s.n +
          " questões. Disponíveis: " +
          group.length +
          ".",
      );
    return group.slice(0, s.n);
  });
}
export function grade(role, answers) {
  const rows = role.subjects
    .map((s) => {
      const subset = answers.filter((a) => a.topic.startsWith(s.name + " • "));
      return {
        name: s.name,
        count: subset.length,
        points: subset.filter((a) => a.ok).length * s.w,
        max: subset.length * s.w,
      };
    })
    .filter((s) => s.count);
  const sum = (k) => rows.reduce((a, b) => a + b[k], 0);
  return {
    rows,
    points: sum("points"),
    max: sum("max"),
    minimum:
      rows.length === role.subjects.length &&
      rows.every((s) => s.points > 0) &&
      sum("points") >= Math.ceil(sum("max") / 2),
  };
}
