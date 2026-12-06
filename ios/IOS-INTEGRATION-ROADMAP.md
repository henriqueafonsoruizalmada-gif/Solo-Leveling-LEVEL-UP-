# Estado da integração

## Implementado no código
- App SwiftUI com aba do PWA e aba de bloqueios.
- Autorização individual FamilyControls e seleção de apps/categorias.
- ManagedSettings para aplicar e remover shields durante a janela aprovada.
- DeviceActivity e extensão para restaurar bloqueios ao final.
- PIN mascarado no Keychain, tentativa limitada e confirmação da pessoa de confiança.
- Snapshot de XP/recompensas do PWA para validação aritmética nativa.
- Tela nativa de aprovação do resgate, com PIN.
- Reconciliação do resgate aprovado se o app fechar antes do PWA salvar.
- Navegação HTTPS externa aberta no Safari; o WebView permanece restrito ao host oficial.

## Validações ainda dependentes de ambiente/Apple
- Teste real em iPhone com autorização Screen Time.
- Aprovação do entitlement Family Controls para distribuição.
- Assinatura e provisioning de app e extensão.
- Teste de reinício, expiração e reinstalação no dispositivo.

## Limite de confiança
As missões são auto-relatadas no PWA. O nativo valida saldo e regras a partir do snapshot e exige o PIN de uma pessoa de confiança; não consegue provar por conta própria que a atividade física/estudo ocorreu.