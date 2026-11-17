import { Button, Select, Tooltip } from 'antd';
import { BankOutlined, CloseOutlined, ReloadOutlined } from '@ant-design/icons';
import { useBusiness } from '../business/useBusiness.js';
export default function BusinessSelector() {
  const {
    organisationId,
    businessName,
    organisations,
    isLoading,
    error,
    selectBusiness,
    refetch,
  } = useBusiness();
  return (
    <div className="business-context">
      <span className="context-label">
        <BankOutlined /> Client context
      </span>
      {error ? (
        <Button
          size="small"
          icon={<ReloadOutlined />}
          onClick={() => refetch()}
        >
          Retry clients
        </Button>
      ) : (
        <div className="business-select-row">
          <Select
            aria-label="Client context"
            showSearch
            optionFilterProp="label"
            value={organisationId}
            loading={isLoading}
            disabled={isLoading}
            onChange={selectBusiness}
            popupMatchSelectWidth={260}
            options={[
              { value: '', label: 'All Clients' },
              ...organisations.map((company) => ({
                value: company._id,
                label: company.name,
              })),
            ]}
            suffixIcon={<span className="selector-chevron">⌄</span>}
          />
          {organisationId && (
            <Tooltip title={`Clear ${businessName}`}>
              <Button
                type="text"
                size="small"
                aria-label="Show all clients"
                icon={<CloseOutlined />}
                onClick={() => selectBusiness('')}
              />
            </Tooltip>
          )}
        </div>
      )}
    </div>
  );
}
