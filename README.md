# garmin-performance
Meu painel pessoal de performance Garmin

## Resumo do dia no WhatsApp (grátis, via CallMeBot)

Todo dia às 07:20 (e em execução manual do workflow) o resumo do dia chega no WhatsApp,
com a miniatura do cartão do dia na prévia do link.

1. Pegue o número atual do CallMeBot em https://www.callmebot.com/blog/free-api-whatsapp-messages/ e salve nos contatos do celular.
2. Mande para ele, pelo WhatsApp: `I allow callmebot to send me messages`
3. Ele responde com a sua **apikey**.
4. No GitHub: Settings → Secrets and variables → Actions → New repository secret:
   - `WHATSAPP_PHONE`: seu número com código do país, ex.: `+5511999998888`
   - `WHATSAPP_APIKEY`: a apikey recebida
5. Teste em Actions → Garmin activity sync → Run workflow. A mensagem sai depois da
   publicação do site (workflow "Publish Garmin dashboard").

Sem esses segredos, o envio é simplesmente pulado.
