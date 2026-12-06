# Contrato de integração PWA ↔ iOS

O PWA atual continua sendo a interface e a fonte local do progresso nesta fase. A camada nativa será a única responsável por aplicar bloqueios reais no iPhone.

## Regras obrigatórias

- Nunca confiar apenas em um evento JavaScript dizendo que uma recompensa foi resgatada.
- O módulo nativo deverá validar a recompensa, o custo em XP, o período de liberação e a expiração antes de remover bloqueios.
- A seleção de aplicativos e os tokens FamilyControls devem permanecer em armazenamento nativo protegido; não serializar tokens para JavaScript nem expô-los ao conteúdo web.
- A ponte WKWebView, quando criada, deverá aceitar somente mensagens e comandos explicitamente permitidos.
- A conclusão de missão e o saldo de XP precisam ser reconciliados para evitar resgates duplicados ou XP negativo.
- O PWA e seu localStorage não podem ser apagados ou sobrescritos durante a migração.

## Fluxo previsto

1. Usuário autoriza Family Controls no iOS.
2. Usuário escolhe os apps que deseja restringir.
3. App nativo aplica ManagedSettings.
4. Usuário conclui missões no LEVEL UP e acumula XP.
5. Usuário solicita o resgate de uma recompensa.
6. Camada nativa valida o resgate e libera os apps pelo período definido.
7. Ao expirar o período, DeviceActivity/monitoramento nativo restaura os bloqueios.

A etapa 6 ainda não está implementada. Os arquivos atuais cobrem apenas a fundação de autorização e seleção.
