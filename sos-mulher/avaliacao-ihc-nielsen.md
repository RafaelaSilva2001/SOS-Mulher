

### Avaliação das 10 heurísticas de Nielsen

1. **Visibilidade do status do sistema:** reforçada com spinners, estados “Atualizando chamados”, “Enviando cadastro”, “Entrando” e “Salvando”.
2. **Correspondência com o mundo real:** mantidos termos conhecidos de emergência, equipe e atendimento.
3. **Controle e liberdade:** perfil possui “Cancelar edição” e chamadas concluídas exigem confirmação antes do encerramento.
4. **Consistência e padrões:** botões, cabeçalhos, estados vazios e mensagens de feedback seguem padrões do Ionic.
5. **Prevenção de erros:** cadastro e login agora validam CPF, telefone, senha e dados essenciais; ações duplas são bloqueadas durante o envio.
6. **Reconhecimento em vez de memorização:** rótulos persistentes nos campos, filtros por situação e status visíveis nos chamados.
7. **Flexibilidade e eficiência:** filtros da central, perfil editável e navegação por abas para ações frequentes.
8. **Design estético e minimalista:** telas organizadas em cartões, hierarquia clara e mensagens diretas.
9. **Recuperação de erros:** falhas ficam em áreas `role="alert"`, incluem orientação de conexão e oferecem “Tentar novamente” na tela inicial.
10. **Ajuda e documentação:** textos auxiliares explicam dados de segurança, acesso restrito e consequências das ações.

Correções aplicadas nesta revisão: estados de carregamento e envio, bloqueio de ações duplicadas, validação ampliada no cadastro, recuperação de falha na carga de chamados, feedback de salvamento no perfil, rótulos acessíveis nas abas e destaque visível de foco. Também foram reforçados contraste e tamanho de áreas acionáveis.

### Verificações executadas

O `npm run lint` foi concluído com sucesso (“All files pass linting”). A compilação `npm run build` foi tentada duas vezes e não concluiu: Angular/esbuild reportou `Acesso negado` ao percorrer diretórios acima do workspace e, em consequência, não conseguiu resolver `src/src/main.ts` e `src/src/styles.scss`. `npm test -- --watch=false` também não conseguiu iniciar por restrições de acesso/resolução a diretórios e módulos Angular no mesmo ambiente; portanto, não há resultado de testes unitários. O aviso de Browserslist informa que a configuração contém navegadores antigos não suportados por esta versão do Angular. A revisão visual interativa não foi concluída nesta etapa. Estes resultados não demonstram defeito de compilação no código, mas também não permitem declarar o build ou a validação visual aprovados.
