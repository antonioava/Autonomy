# Autonomy

App web (instalável no celular) para saber quantos km o veículo ainda roda até o tanque secar.

Feito com React + Vite (PWA) e Firebase (login com Google e Firestore), publicado no GitHub Pages.

## Configurar o Firebase (uma vez)

1. Crie um projeto em https://console.firebase.google.com
2. Em **Authentication > Método de login**, ative o provedor **Google**.
3. Em **Firestore Database**, crie o banco (modo produção).
4. Em **Configurações do projeto > Seus apps**, adicione um app **Web** e copie a configuração.
5. Copie `.env.example` para `.env.local` e preencha os valores.

## Rodar localmente

```bash
npm install
npm run dev
```

## Publicar (GitHub Pages)

O site é publicado automaticamente em **https://antonioava.github.io/Autonomy/** a cada push na `main`.

Configuração (uma vez):

1. No GitHub, em **Settings > Pages**, escolha **Source: GitHub Actions**.
2. Em **Settings > Secrets and variables > Actions > Variables**, crie a variável `FIREBASE_CONFIG` e cole nela o bloco `firebaseConfig` inteiro do console do Firebase (ou crie as variáveis `VITE_FIREBASE_*` separadas).
3. No Firebase, em **Authentication > Configurações > Domínios autorizados**, adicione `antonioava.github.io`.
4. Para publicar as regras do Firestore, cole o conteúdo de `firestore.rules` em **Firestore Database > Regras** (ou use `firebase deploy --only firestore:rules`).

Depois de publicado, no celular abra o site e use **Adicionar à tela inicial** para instalar como app.

## Dados

Tudo fica em `usuarios/{uid}/...` no Firestore, e as regras em `firestore.rules` só deixam cada pessoa ver os próprios dados.

## Manutenção

A aba **Manutenção** guarda o histórico de serviços (`usuarios/{uid}/veiculos/{id}/servicos`) e avisa quando um item está chegando (80% do intervalo) ou vencido, pelo que vier primeiro: km ou tempo. O km total vem do hodômetro informado uma vez (campo `odometro` do veículo) somado ao que o trip marca; a cada abastecimento o trip zerado é somado ao hodômetro.

O holograma 3D usa `three` e só é baixado quando a aba é aberta.
