# Contrato de integração PWA ↔ iOS

O PWA atual continua sendo a interface e a fonte local do progresso nesta fase. A camada nativa será a única responsável por aplicar bloqueios reais no iPhone.

## Regras obrigatórias
- Nunca confiar apenas em um evento JavaScript dizendo que uma recompensa foi resgatada.
- O módulo nativo deverá validar recompensa, custo em XP, período de liberação e expiração antes de remover bloqueios.
- A seleção FamilyControls é codificada e mantida no App Group nativo; tokens nunca são serializados para JavaScript.
- A ponte WKWebView, quando criada, deverá aceitar somente mensagens e comandos explicitamente permitidos.
- Conclusões de missões e saldo XP precisam ser reconciliados para evitar resgates duplicados ou XP negativo.
- O PWA e seu localStorage não podem ser apagados ou sobrescritos durante a migração.
- O PIN confiável nunca deve ser enviado ao JavaScript, armazenado no localStorage/UserDefaults ou escrito em logs.

## Implementado nesta etapa
1. Autorização individual Family Controls.
2. Seleção de apps/categorias com FamilyActivityPicker.
3. Persistência da seleção em App Group compartilhado.
4. Ativação manual de ManagedSettings.
5. Agendamento DeviceActivity para período de liberação iniciado após validação nativa.
6. Extensão DeviceActivityMonitor que restaura bloqueios ao término do intervalo.
7. Reconciliação do estado persistido ao abrir o app.
8. Base de armazenamento/verificação de PIN de quatro dígitos no Keychain, sem expor o PIN em texto para a interface.

## Ainda não implementado
- Tela nativa de configuração do PIN pela pessoa de confiança e teclado com quatro indicadores ocultos.
- Proteção contra tentativas repetidas (limite de tentativas e intervalo de espera); PIN de quatro dígitos tem baixa entropia e não deve ser tratado como proteção forte sem esse controle.
- Validador nativo de XP/recompensas conectado ao PWA.
- Ponte segura WKWebView e reconciliação/migração de dados.
- Build validado em simulador e iPhone físico, além de distribuição com entitlement aprovado.

A função de liberação temporária é uma API interna nativa e não deve ser exposta diretamente a JavaScript. Até existir validador nativo, não há fluxo de recompensa conectado ao bloqueio real.
