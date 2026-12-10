import { NextApiResponse } from 'next';
import { getAndValidateNoc, redirectTo } from '../../utils/apiUtils';
import { NextApiRequestWithSession } from '../../interfaces';
import { getMultiOperatorExternalProductsByNoc } from '../../data/auroradb';
import { buildExportName, getActiveOrPendingProducts, triggerExport } from '../../utils/apiUtils/export';

export default async (req: NextApiRequestWithSession, res: NextApiResponse): Promise<void> => {
    const noc = getAndValidateNoc(req, res);

    const products = await getMultiOperatorExternalProductsByNoc(noc);
    const activeOrPendingProducts = getActiveOrPendingProducts(products);

    const exportName = buildExportName(`${noc}_MULTIOPERATOR`);
    const links = activeOrPendingProducts.map((product) => product.matchingJsonLink);

    await triggerExport({ noc, paths: links, exportPrefix: exportName });

    redirectTo(res, `/products/exports?exportStarted=${encodeURIComponent(exportName)}`);
    return;
};
