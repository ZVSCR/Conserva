const {
    listarExtratoUsuario,
    listarComprasUsuario,
    listarComprasUsuarioData,
    listarCompraPorId,
    atualizarCompraPorId,
    atualizarPorCompraId,
    atualizarInstanciasPorCompraId,
    createCompraVazia,
    CompraNaoEncontradaError,
    ItemCompraNaoEncontradoError,
    GranularidadeInvalidaError,
    ItemCompraConflitoError,
    ItemJaUsadoEmReceitaError,
    apagarCompraPorId
} = require('../repositories/compraRepository');

const {
    createCompraService,
    adicionaItensACompraService
} = require('../services/compraService');

const {
    validateCreateCompraPayload,
    validateItensPayload
} = require('../middleware/compraValidator');
const { quantidadeRepresentavel } = require('../services/granularidadeService');

const {
    valorUnitarioRepresentavel,
    precoTotalRepresentavel,
    PrecoInvalidoError
} = require('../services/precoService');

const allowedFields = [
    'quantidade',
    'preco_total_item',
    'nome_item',
    'unidade_de_medida',
    'validade_estimada'
];

const allowedBulkFields = [
    'preco_total_item',
    'nome_item',
    'validade_estimada'
];

const allowedCompraFields = [
    'data_compra',
    'estabelecimento'
];

const invalidResult = (message) => ({
    isValid: false,
    message
});

const hasField = (body, field) =>
    Object.prototype.hasOwnProperty.call(body, field) &&
    body[field] !== undefined;

const isValidIsoDate = (value) => {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
    }

    const date = new Date(`${value}T00:00:00.000Z`);

    return !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === value;
};

const isValidIsoDateTime = (value) => {
    if (isValidIsoDate(value)) {
        return true;
    }

    if (typeof value !== 'string') {
        return false;
    }

    const match = /^(\d{4}-\d{2}-\d{2})T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,6})?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)?$/.exec(value);

    return match !== null && isValidIsoDate(match[1]);
};

const parsePositiveIntegerParam = (value) => {
    if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) {
        return null;
    }

    const parsedValue = Number(value);

    return Number.isSafeInteger(parsedValue) ? parsedValue : null;
};


const validateCompraPayload = (body, priceField = 'preco_total_item') => {
    if (body === null || typeof body !== 'object' || Array.isArray(body)) {
        return invalidResult('O corpo da requisição deve ser um objeto JSON.');
    }

    const camposPermitidos = allowedFields.map(field => field === 'preco_total_item' ? priceField : field);
    const receivedFields = Object.keys(body);
    const unknownFields = receivedFields.filter((field) =>
        !camposPermitidos.includes(field)
    );

    if (unknownFields.length > 0) {
        return invalidResult(
            `Campos não permitidos: ${unknownFields.join(', ')}.`
        );
    }

    const hasAtLeastOneField = camposPermitidos.some((field) =>
        hasField(body, field)
    );

    if (!hasAtLeastOneField) {
        return invalidResult(
            'Forneça ao menos um campo válido para atualização.'
        );
    }

    if (hasField(body, 'quantidade')) {
        const { quantidade } = body;

        if (
            typeof quantidade !== 'number' ||
            !Number.isFinite(quantidade) ||
            quantidade <= 0
        ) {
            return invalidResult(
                'quantidade deve ser um número maior que zero.'
            );
        }
        if (!quantidadeRepresentavel(quantidade)) {
            return invalidResult('quantidade deve ter até duas casas decimais e caber no campo do banco.');
        }
    }

    if (hasField(body, priceField)) {
        const preco_total_item = body[priceField];

        if (
            typeof preco_total_item !== 'number' ||
            !Number.isFinite(preco_total_item) ||
            preco_total_item < 0
        ) {
            return invalidResult(
                `${priceField} deve ser um número maior ou igual a zero.`
            );
        }
        const precoRepresentavel = priceField === 'valor_unitario'
            ? valorUnitarioRepresentavel(preco_total_item)
            : precoTotalRepresentavel(preco_total_item);
        if (!precoRepresentavel) {
            const casasDecimais = priceField === 'valor_unitario' ? 'dez' : 'duas';
            return invalidResult(`${priceField} deve ter até ${casasDecimais} casas decimais e caber no campo do banco.`);
        }
    }

    if (hasField(body, 'nome_item')) {
        const { nome_item } = body;

        if (
            typeof nome_item !== 'string' ||
            nome_item.trim().length === 0 ||
            nome_item.length > 100
        ) {
            return invalidResult(
                'nome_item deve ser um texto não vazio de até 100 caracteres.'
            );
        }
    }

    if (hasField(body, 'unidade_de_medida')) {
        const { unidade_de_medida } = body;

        if (
            typeof unidade_de_medida !== 'string' ||
            unidade_de_medida.trim().length === 0 ||
            unidade_de_medida.length > 20
        ) {
            return invalidResult(
                'unidade_de_medida deve ser um texto não vazio de até 20 caracteres.'
            );
        }
    }

    if (hasField(body, 'validade_estimada')) {
        const { validade_estimada } = body;

        if (
            validade_estimada !== null &&
            !isValidIsoDate(validade_estimada)
        ) {
            return invalidResult(
                'validade_estimada deve ser uma data válida no formato YYYY-MM-DD ou null.'
            );
        }
    }

    return { isValid: true };
};

const validateBulkCompraPayload = (body) => {
    if (body === null || typeof body !== 'object' || Array.isArray(body)) {
        return invalidResult('novosValores deve ser um objeto JSON.');
    }

    const unsupportedFields = Object.keys(body).filter((field) =>
        !allowedBulkFields.includes(field)
    );

    if (unsupportedFields.length > 0) {
        return invalidResult(
            `Na atualização coletiva, somente nome_item, preco_total_item e validade_estimada são permitidos. Campos recebidos: ${unsupportedFields.join(', ')}.`
        );
    }

    return validateCompraPayload(body);
};

const validateAtualizacaoCompraPayload = (body) => {
    if (body === null || typeof body !== 'object' || Array.isArray(body)) {
        return invalidResult('O corpo da requisição deve ser um objeto JSON.');
    }

    const receivedFields = Object.keys(body);
    const unknownFields = receivedFields.filter((field) =>
        !allowedCompraFields.includes(field)
    );

    if (unknownFields.length > 0) {
        return invalidResult(
            `Campos não permitidos: ${unknownFields.join(', ')}.`
        );
    }

    const hasAtLeastOneField = allowedCompraFields.some((field) =>
        hasField(body, field)
    );

    if (!hasAtLeastOneField) {
        return invalidResult(
            'Forneça ao menos um campo válido para atualização da compra.'
        );
    }

    if (
        hasField(body, 'data_compra') &&
        !isValidIsoDateTime(body.data_compra)
    ) {
        return invalidResult(
            'data_compra deve ser uma data ISO válida no formato YYYY-MM-DD ou uma data/hora ISO.'
        );
    }

    if (hasField(body, 'estabelecimento')) {
        const { estabelecimento } = body;

        if (
            estabelecimento !== null &&
            (
                typeof estabelecimento !== 'string' ||
                estabelecimento.trim().length === 0 ||
                estabelecimento.length > 50
            )
        ) {
            return invalidResult(
                'estabelecimento deve ser um texto não vazio de até 50 caracteres ou null.'
            );
        }
    }

    return { isValid: true };
};

async function listarCompras(req, res) {
    try {
        if (req.query.resumo === 'true') {
            const extrato = await listarExtratoUsuario(req.compraUsuarioId);
            return res.status(200).json({
                status: 'success',
                data: extrato.compras,
                gasto_total: extrato.gasto_total
            });
        }
        const compras = await listarComprasUsuario(req.compraUsuarioId);
        return res.status(200).json({
            status: 'success',
            message: 'Acesso bem sucedido.',
            data: compras
        });
    } catch (erro) {
        res.status(500).json({
            erro: 'Erro ao buscar compras no banco de dados'
        });
    }
}

async function listarComprasData(req, res) {
    try {
        const usuarioId = req.compraUsuarioId;
        const { dataInicio, dataFim } = req.query;

        const compras = await listarComprasUsuarioData(usuarioId, dataInicio, dataFim);

        return res.status(200).json({
            status: 'success',
            message: 'Acesso bem sucedido.',
            data: compras
        });
    } catch (erro) {
        console.error('Erro ao buscar compras:', erro);
        res.status(500).json({
            erro: 'Erro ao buscar compras no banco de dados'
        });
    }
}

async function listarItensPorCompra(req, res) {
    try {
        const usuarioId = req.compraUsuarioId;
        const compraId = parsePositiveIntegerParam(req.params.compraId)

        if (compraId === null) {
            return res.status(400).json({
                erro: 'compraId deve ser um inteiro positivo.'
            });
        }

        const itens = await listarCompraPorId(usuarioId, compraId);
        return res.status(200).json({
            status: 'success',
            message: 'Acesso bem sucedido.',
            data: itens
        });
    } catch (erro) {
        if (erro instanceof CompraNaoEncontradaError) {
            return res.status(404).json({
                erro: 'Compra não encontrada'
            });
        }

        return res.status(500).json({
            erro: 'Erro ao buscar itens da compra'
        });
    }
}

async function atualizarCompra(req, res) {
    try {
        const compraId = parsePositiveIntegerParam(req.params.compraId);

        if (compraId === null) {
            return res.status(400).json({
                erro: 'compraId deve ser um inteiro positivo.'
            });
        }

        const validation = validateAtualizacaoCompraPayload(req.body);
        if (!validation.isValid) {
            return res.status(400).json({
                erro: validation.message
            });
        }

        const { data_compra, estabelecimento } = req.body;
        const compraAtualizada = await atualizarCompraPorId(req.compraUsuarioId, compraId, {
            data_compra,
            estabelecimento
        });

        return res.status(200).json({
            status: 'success',
            message: 'Compra atualizada com sucesso.',
            data: compraAtualizada
        });
    } catch (erro) {
        if (erro instanceof CompraNaoEncontradaError) {
            return res.status(404).json({
                erro: erro.message
            });
        }

        return res.status(500).json({
            erro: 'Erro ao atualizar compra no banco'
        });
    }
}

async function atualizarItensPorCompra(req, res) {
    try {
        const compraId = parsePositiveIntegerParam(req.params.compraId);
        const itemId = parsePositiveIntegerParam(req.params.itemId);

        if (compraId === null) {
            return res.status(400).json({
                erro: 'compraId deve ser um inteiro positivo.'
            });
        }

        if (itemId === null) {
            return res.status(400).json({
                erro: 'itemId deve ser um inteiro positivo.'
            });
        }

        const validation = validateCompraPayload(req.body);
        if (!validation.isValid) {
            return res.status(400).json({
                erro: validation.message
            });
        }

        const { quantidade, preco_total_item, nome_item, unidade_de_medida, validade_estimada } = req.body;

        const resultadoAtualizacao = await atualizarPorCompraId(req.compraUsuarioId, itemId, compraId, {
            quantidade,
            preco_total_item,
            nome_item,
            unidade_de_medida,
            validade_estimada
        });

        res.status(200).json({
            status: 'success',
            message: 'Itens atualizados com sucesso.',
            data: resultadoAtualizacao
        });
    } catch (erro) {
        if (erro instanceof ItemCompraNaoEncontradoError) {
            return res.status(404).json({
                erro: erro.message
            });
        }

        if (erro instanceof GranularidadeInvalidaError) {
            return res.status(400).json({ erro: erro.message });
        }

        if (erro instanceof ItemCompraConflitoError) {
            return res.status(409).json({ erro: erro.message });
        }

        if (erro instanceof ItemJaUsadoEmReceitaError) {
            return res.status(409).json({ erro: erro.message });
        }

        if (erro instanceof PrecoInvalidoError) {
            return res.status(400).json({ erro: erro.message });
        }

        res.status(500).json({
            erro: 'Erro ao atualizar itens da compra no banco'
        });
    }
}

async function atualizarInstanciasPorCompra(req, res) {
    try {
        const compraId = parsePositiveIntegerParam(req.params.compraId);

        if (compraId === null) {
            return res.status(400).json({
                erro: 'compraId deve ser um inteiro positivo.'
            });
        }

        if (req.body === null || typeof req.body !== 'object' || Array.isArray(req.body)) {
            return res.status(400).json({ erro: 'O corpo da requisição deve ser um objeto JSON.' });
        }

        const { itemBusca, novosValores } = req.body;

        if (!itemBusca || typeof itemBusca !== 'object' || Array.isArray(itemBusca)) {
            return res.status(400).json({
                erro: 'itemBusca deve conter nome_item, quantidade, unidade_de_medida e valor_unitario.'
            });
        }

        const { nome_item, quantidade, unidade_de_medida, valor_unitario, validade_estimada } = itemBusca;

        if (
            nome_item === undefined ||
            quantidade === undefined ||
            unidade_de_medida === undefined ||
            valor_unitario === undefined
        ) {
            return res.status(400).json({
                erro: 'itemBusca deve conter nome_item, quantidade, unidade_de_medida e valor_unitario.'
            });
        }

        const buscaValidation = validateCompraPayload(itemBusca, 'valor_unitario');
        if (!buscaValidation.isValid) {
            return res.status(400).json({ erro: buscaValidation.message });
        }

        const validation = validateBulkCompraPayload(novosValores);
        if (!validation.isValid) {
            return res.status(400).json({
                erro: validation.message
            });
        }

        const {
            preco_total_item: novoPrecoTotal,
            nome_item: novoNomeItem,
            validade_estimada: novaValidadeEstimada
        } = novosValores;

        const resultadoAtualizacao = await atualizarInstanciasPorCompraId(
            req.compraUsuarioId,
            compraId,
            { nome_item, quantidade, unidade_de_medida, valor_unitario, validade_estimada },
            {
                preco_total_item: novoPrecoTotal,
                nome_item: novoNomeItem,
                validade_estimada: novaValidadeEstimada
            }
        );

        res.status(200).json({
            status: 'success',
            message: 'Itens atualizados com sucesso.',
            data: resultadoAtualizacao
        });
    } catch (erro) {
        if (erro instanceof ItemCompraNaoEncontradoError) {
            return res.status(404).json({
                erro: erro.message
            });
        }

        if (erro instanceof GranularidadeInvalidaError) {
            return res.status(400).json({ erro: erro.message });
        }

        if (erro instanceof ItemJaUsadoEmReceitaError) {
            return res.status(409).json({ erro: erro.message });
        }

        if (erro instanceof PrecoInvalidoError) {
            return res.status(400).json({ erro: erro.message });
        }

        return res.status(500).json({
            erro: 'Erro ao atualizar itens da compra no banco'
        });
    }
}
// Exemplo de JSON a ser recebido:
// {
//     "usuario_id": 7,
//     "data_compra": "2026-09-20",
//     "estabelecimento": "Atacadão",
//     "itens": [
//         {
//             "nome_item": "Arroz",
//             "quantidade": 2,
//             "unidade_de_medida": "kg",
//             "valor_unitario": 8.5,
//             "validade_estimada": "2027-03-01"
//         }
//     ]
// }

async function createCompraVaziaController(req, res) {
    try {
        const { data_compra, estabelecimento } = req.body;
        const resultado = await createCompraVazia(req.compraUsuarioId, data_compra, estabelecimento);
        res.status(201).json(resultado);
    } catch (erro) {
        console.error(erro)
        res.status(500).json({
            erro: 'Erro ao criar compra'
        });
    }
}

async function createCompra(req, res) {

    // Valida payload
    const validation = validateCreateCompraPayload(req.body);
    if (!validation.isValid) {

        return res.status(400).json({
            error: validation.errors
        });
    }

    const userId = req.compraUsuarioId;

    try {

        // Chama serviço de criar compra
        const result = await createCompraService(userId, req.body);

        return res.status(201).json({
            message: 'Compra registrada com sucesso.',
            compra: result.id
        });
    } catch (error) {

        // Log de descrição do erro encontrado
        console.log('Erro ao registrar compra:', error);

        if (error instanceof PrecoInvalidoError) {
            return res.status(400).json({ error: error.message });
        }

        // Retorna status 500 de erro
        return res.status(500).json({
            error: 'Erro interno do servidor.'
        });
    }

}

async function apagarCompra(req, res) {
    try {
        const compraId = parsePositiveIntegerParam(req.params.compraId);

        if (compraId === null) {
            return res.status(400).json({
                erro: 'compraId deve ser um inteiro positivo.'
            });
        }

        const compraRemovida = await apagarCompraPorId(req.compraUsuarioId, compraId);

        return res.status(200).json({
            status: 'success',
            message: 'Compra removida com sucesso.',
            data: compraRemovida
        });
    } catch (erro) {
        if (erro instanceof CompraNaoEncontradaError) {
            return res.status(404).json({
                erro: erro.message
            });
        }

        return res.status(500).json({
            erro: 'Erro ao remover compra no banco'
        });
    }
}



async function adicionaItensACompra(req, res) {

    // TODO: Definir endpoint desta tarefa

    // Valida payload
    const validation = validateItensPayload(req.body);
    if (!validation.isValid) {

        return res.status(400).json({
            error: validation.errors
        });
    }

    const userId = req.compraUsuarioId;
    const compraId = parsePositiveIntegerParam(req.params.compraId);
    // Valida ID de compra
    if (!Number.isSafeInteger(compraId) || compraId <= 0) {

        return res.status(400).json({
            error: [{
                field: 'compra_id',
                message: 'Informe um ID de compra inteiro e positivo.'
            }]
        });
    }

    try {

        // Chama serviço de atualizar compra com novos itens
        const result = await adicionaItensACompraService(userId, compraId, req.body);

        return res.status(200).json({
            message: 'Compra atualizada com novos itens com sucesso.',
            compra: result.id
        });

    } catch (error) {

        // Log de descrição do erro encontrado
        console.log('Erro ao adicionar itens:', error);

        if (error instanceof CompraNaoEncontradaError) {
            return res.status(404).json({ error: error.message });
        }

        if (error instanceof PrecoInvalidoError) {
            return res.status(400).json({ error: error.message });
        }

        // Retorna status 500 de erro
        return res.status(500).json({
            error: 'Erro interno do servidor.'
        });
    }

}

module.exports = {
    listarCompras,
    listarItensPorCompra,
    listarComprasData,
    atualizarCompra,
    atualizarItensPorCompra,
    atualizarInstanciasPorCompra,
    adicionaItensACompra,
    createCompraVaziaController,
    createCompra,
    apagarCompra
};
