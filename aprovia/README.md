# AprovIA • edição de desenvolvimento

A raiz continua servindo o Logos. O novo ponto de entrada é /aprovia/ no Pages. O catálogo anterior fica em catalogo.html. A versão original está em backup/solo-49ba56a. Não faça merge se quiser manter o Pages inalterado.

## Execução e testes

Dentro de aprovia, com Python 3.11+ e Node 22+ para testes, execute

```sh
python3 -m pip install -r requirements.txt
node test.mjs
python3 -B scripts/test_server.py
python3 -B scripts/server.py
```

Abra http://localhost:3000/ no servidor pessoal. A interface usa módulos ES, sem compilação. O progresso é local por navegador e origem. Exporte em Início antes de trocar de aparelho ou limpar dados. Evite cópias de terceiros. O armazenamento local possui limite. A biblioteca admite links HTTPS e JSON.

## Fontes e atualização

* Execute `python3 scripts/update.py` para atualizar PCI Concursos, geografia do IBGE e conferir os links curados de data/official.json. A rotina existente do GitHub Actions roda nos minutos 23 e 53 na branch padrão e usa cache. A versão de desenvolvimento requer integração na main para participar da publicação. O servidor de prévia não executa cron. A interface consulta o arquivo a cada cinco minutos enquanto aberta e avisa mudanças nos planos. A ausência de anúncio pode significar fim das inscrições.
* Os quatro links curados da PCAC estão em data/official.json. O programa usa o edital 001 SEAD/PCAC de 05/11/2026, itens 3, 10 e Anexo III, e o calendário retificado no edital 002. Acessar a banca para se inscrever. Para reconstruir, baixe o PDF de abertura e use `python3 scripts/edital.py caminho.pdf` com pdftotext do Poppler. O hash protege os limites de linhas revisados. Outra edição requer revisão do adaptador. Disciplinas longas podem agrupar vários tópicos. As datas não são substituídas automaticamente quando um documento muda.
* Os demais concursos admitem transcrição manual. Os anúncios são secundários, podem ter campos incompletos e precisam de conferência. DOU, diários estaduais e municipais são atalhos. Ainda falta coleta sistemática deles, de novas retificações, provas, gabaritos e mudanças legais por assunto. O serviço legislativo do Logos permanece separado. Não há notificações fora do app.

## Método e importação

O plano recalcula a cada acesso e registro. Usa pontos previstos por bloco, termos coincidentes com as atribuições, erros e incidência quando disponível. A extensão ajuda a agrupar blocos se o prazo for curto. Não há garantia de que caibam no tempo configurado. Dias extras ficam para prática e revisões. O agendamento cobre até 730 dias e atualiza a próxima revisão após registro, com intervalos de 1, 7, 15 e 30 dias. Erros reiniciam a sequência.

Em Biblioteca, importe JSON com role igual ao nome exato do perfil e listas opcionais exams e questions. Use somente dados conferidos. Testes sintéticos ficam separados em test.mjs.

* Cada prova requer source HTTPS única, date ISO, reviewed verdadeiro, similarity entre 0 exclusivo e 1, sameBoard booleano e topics com chaves iguais aos identificadores da tela Estudar. Verdadeiro significa presença, falso significa ausência verificada. Omita dados desconhecidos. Revise cargo, atribuições e compatibilidade do programa antes de atribuir similaridade.
* A incidência é a fração ponderada de provas com o tema. O peso decai pela metade em 1095 dias, multiplica pela similaridade e pela metade fora da banca. Janela de 3652 dias. Mínimos heurísticos de 8 fontes, peso 3 e amostra efetiva 6 pela razão entre quadrado da soma e soma dos quadrados dos pesos. Confiança qualitativa moderada a partir de 20 efetivas, baixa abaixo disso. Faixas em 25, 50 e 75%. Não é uma previsão calibrada. Não há corpus histórico instalado, deduplicação de espelhos, análise de distratores, dificuldade ou tendência automática.
* Cada questão requer topic, prompt, choices com cinco textos, key de 0 a 4, solution, why com cinco justificativas, source HTTPS e type igual a Oficial ou Inédita · IA. Para Oficial é obrigatório registrar authorization e validar externamente o direito de reprodução. O app não certifica licenças. O material inicial inclui cinco fichas e 17 exercícios de lógica, sem provas oficiais reproduzidas. Ainda faltam aulas completas, mapas e revisão jurídica. Não há cobertura para simulado integral sem importar questões adicionais. Na PCAC, a objetiva completa usa cinco horas, pesos e mínimos do item 10.5. Para cargos com discursiva simultânea, reserve parte do tempo. A discursiva não é simulada. Outros perfis usam os pesos informados, sem critérios eliminatórios ou penalizações personalizados.

## Servidor pessoal e custos

O Pages serve somente arquivos estáticos. Use o servidor Python em rede privada, com HTTPS e proxy autenticado para uso remoto. Não exponha o servidor de desenvolvimento diretamente à internet. A API usa a mesma origem, em /api. Configure variáveis no ambiente protegido do processo, nunca em arquivos servidos ou versionados.

* APROVIA_TOKEN deve ser um segredo aleatório exclusivo de pelo menos 24 caracteres, gerado por exemplo com openssl rand -hex 32. Informe somente esse token na aba Tutor IA. Uma instância atende uma pessoa. A cópia SQLite é manual e substitui o registro anterior. APROVIA_DB deve apontar para um arquivo persistente fora da pasta pública. Por padrão usa o diretório acima do repositório. Não há contas multiusuário nem criptografia própria do banco.
* OPENAI_API_KEY ativa a Responses API com OPENAI_MODEL opcional, padrão gpt-4.1-mini. Requer acesso ao modelo e faturamento. Limite de quatro pedidos por minuto e 2000 tokens de saída por resposta. Preços em https://openai.com/api/pricing/. O tutor recebe dados do contexto descritos na interface, não navega nem executa mudanças. Confira as respostas nas fontes oficiais. Sem chave, a API não gera respostas. Os testes cobrem o bloqueio e a persistência, sem chamadas pagas.
* Python, Node, SQLite, Poppler e frontend não exigem assinatura. Verifique cotas do Pages, Actions, hospedagem, disco e tráfego. Antes de produção, implementar autenticação individual, controle de custos por usuário, backups e revisão de privacidade.
