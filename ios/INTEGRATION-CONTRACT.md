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
- O PIN de quatro dígitos é uma barreira de compromisso, não segurança forte: limitar tentativas, não oferecer consulta/alteração no fluxo normal e explicar que apagar/reconfigurar o dispositivo pode contornar controles locais.

## Implementado nesta etapa
1. Autorização individual Family Controls.
2. Seleção de apps/categorias com FamilyActivityPicker.
3. Persistência da seleção em App Group compartilhado.
4. Ativação manual de ManagedSettings.
5. Agendamento DeviceActivity para período de liberação iniciado após validação nativa.
6. Extensão DeviceActivityMonitor que restaura bloqueios ao término do intervalo.
7. Reconciliação do estado persistido ao abrir o app.
8. Armazenamento e verificação de PIN de quatro dígitos no Keychain.
9. Tela nativa para configuração inicial pela pessoa de confiança, com campos mascarados e confirmação.
10. Limite local de cinco tentativas incorretas, seguido de espera de 15 minutos.
11. Componente de entrada mascarada reutilizável para futura validação de resgate.

## Ainda não implementado
- Tela/fluxo seguro de validação do PIN integrado a uma recompensa real; o componente de entrada atual é apenas a base visual e de verificação.
- Política de recuperação/alteração do PIN que exija autorização da pessoa de confiança.
- Validador nativo de XP/recompensas conectado ao PWA.
- Ponte segura WKWebView e reconciliação/migração de dados.
- Build validado em simulador e iPhone físico, além de distribuição com entitlement aprovado.

A função de liberação temporária é uma API interna nativa e não deve ser exposta diretamente a JavaScript. Até existir validador nativo, não há fluxo de recompensa conectado ao bloqueio real.
