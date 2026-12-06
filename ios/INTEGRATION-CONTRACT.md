# Contrato PWA ↔ iOS

## Fluxo implementado
1. O PWA envia ao canal nativo um snapshot reduzido de histórico, recompensas e resgates após salvar.
2. O snapshot não contém fotos, justificativas nem tokens FamilyControls.
3. Ao pedir um resgate dentro do app iOS, o nativo recalcula XP disponível e quantidade de missões a partir do snapshot recebido.
4. O nativo exige autorização FamilyControls, proteção ativa, apps selecionados, PIN configurado e ausência de outro período ativo.
5. A pessoa de confiança confere os dados apresentados e digita o PIN em uma tela SwiftUI mascarada.
6. Somente após a validação do PIN o nativo agenda DeviceActivity, grava o resgate ativo no App Group e remove os shields.
7. A extensão DeviceActivityMonitor restaura os shields ao fim do intervalo e remove o registro temporário.
8. A resposta nativa informa ao PWA o resgate aprovado; o PWA registra o custo no seu histórico. Se o app fechar no intervalo entre a liberação e o registro web, o resgate nativo é reconciliado no próximo sync.

## Limites da janela de recompensa
A API DeviceActivity da Apple exige intervalos de pelo menos 15 minutos. Esta integração limita cada recompensa a 15–1439 minutos (até 23h59) para evitar intervalos curtos ou que cruzem um dia inteiro. O iOS também pode entregar callbacks do monitor quando o dispositivo é usado fora do intervalo; a restauração deve ser confirmada em aparelho físico.

## Segurança e limites
- Mensagens aceitas apenas do frame principal HTTPS no host oficial do GitHub Pages.
- A ponte não aceita comandos para desligar proteção ou escolher tokens.
- O PIN nunca sai do Keychain nem é enviado ao JavaScript.
- O PWA envia dados de progresso que podem ser alterados pelo próprio usuário; o nativo valida a aritmética e a pessoa de confiança deve conferir o cumprimento real das tarefas antes de autorizar. Não se afirma que o snapshot é uma prova criptográfica de execução.
- A tela de desativação da proteção também exige PIN.
- O PIN tem quatro dígitos e bloqueio de 15 minutos após cinco falhas. Não é uma barreira contra alguém que controla o aparelho e consegue remover/reconfigurar o app.

## Provisionamento do App Group
O grupo group.app.levelup.ios precisa existir na conta Apple Developer e estar incluído nos perfis de provisionamento do app e da extensão. O app não ativa bloqueios nem libera recompensas quando o armazenamento compartilhado não está disponível.

## Migração
Safari e WKWebView não compartilham localStorage. Use Exportar backup (.json) no Safari e Importar backup dentro do app nativo. Nenhum código de migração apaga o armazenamento Safari.

## Dependências externas
A compilação de simulador não aprova entitlement Family Controls para distribuição, não cria assinatura e não substitui teste em iPhone físico.