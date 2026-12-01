export function limitarQuantidadeDuasCasas(valor) {
    const texto = String(valor ?? "");
    const separadorDecimal = texto.indexOf(".");
    return separadorDecimal === -1 ? texto : texto.slice(0, separadorDecimal + 3);
}

export function prepararItensParaCompra(itens) {
    return itens.map((item) => ({
        nome_item: item.nome_padronizado.trim(),
        quantidade: Number(item.quantidade),
        unidade_de_medida: item.medida,
        preco_total_item: Number(item.preco_total_item),
        ...(item.validade_estimada ? { validade_estimada: item.validade_estimada } : {}),
    }));
}
