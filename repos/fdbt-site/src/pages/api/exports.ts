import { NextApiResponse } from 'next';
import { getAndValidateNoc } from '../../utils/apiUtils';
import { NextApiRequestWithSession } from '../../interfaces';
import { getAllProductsByNoc } from '../../data/auroradb';
import { buildExportName, getActiveOrPendingProducts, triggerExport } from '../../utils/apiUtils/export';

export default async (req: NextApiRequestWithSession, res: NextApiResponse): Promise<void> => {
    const noc = getAndValidateNoc(req, res);
    const products = await getAllProductsByNoc(noc);
    // 1. filter out multi-operator external products since they have a separate export page
    const productsWithoutMultiOperatorExternal = products.filter((product) => product.fareType !== 'multiOperatorExt');
    const activeOrPendingProducts = getActiveOrPendingProducts(productsWithoutMultiOperatorExternal);

    const exportName = buildExportName(noc);
    const links = activeOrPendingProducts.map((product) => product.matchingJsonLink);

    await triggerExport({ noc, paths: links, exportPrefix: exportName });

    res.setHeader('X-Export-Name', encodeURIComponent(exportName));
    res.status(204).send('');
};
