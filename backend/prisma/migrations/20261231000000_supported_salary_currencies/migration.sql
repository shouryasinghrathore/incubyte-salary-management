ALTER TABLE "SalaryRecord"
    DROP CONSTRAINT "SalaryRecord_currencyCode_format_check",
    ADD CONSTRAINT "SalaryRecord_currencyCode_supported_check"
        CHECK ("currencyCode" IN ('INR', 'USD', 'GBP', 'EUR', 'SGD', 'AUD'));
