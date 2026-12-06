# Compilação iOS

O projeto Xcode é gerado a partir de project.yml com o XcodeGen. O arquivo de projeto gerado não precisa ser versionado.

## Validação automática

O workflow .github/workflows/ios-build.yml instala o XcodeGen em um runner macOS, gera o projeto e tenta compilar para o simulador iOS sem assinatura.

## Limites desta etapa

- A compilação para simulador não equivale a instalar ou testar no iPhone.
- O entitlement Family Controls está declarado, mas a aprovação da Apple e a assinatura apropriada ainda são necessárias para distribuição e uso real.
- Esta etapa não implementa ainda persistência dos apps selecionados, bloqueio temporizado, DeviceActivityMonitor nem integração com o portal de recompensas.
- Nenhum arquivo do PWA ou a chave localStorage levelup-local-v2 é alterado.
- Não coloque certificados, chaves privadas, perfis de provisionamento ou senhas no repositório.
