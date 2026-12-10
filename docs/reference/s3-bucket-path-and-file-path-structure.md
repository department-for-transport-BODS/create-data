# S3 Bucket Path & File path Structure

## User Data S3 Bucket Path & File path Structure

```
/<user_data_bucket_name>
    /fareStages
      /unvalidated
        /<NOCCODE>
          /unvalidated_<NOCCODE>_<LINENUMNER>_<date_time>.csv
          /unvalidated_<NOCCODE>_<LINENUMNER>_<date_time>.csv
          /unvalidated_<NOCCODE>_<LINENUMNER>_<date_time>.csv
      /validated
        /<NOCCODE>
         /validated_<NOCCODE>_<LINENUMNER>_<date_time>.csv
         /validated_<NOCCODE>_<LINENUMNER>_<date_time>.csv
    /matching
      /<NOCCODE>
        /matching_<NOCCODE>_<LINENUMNER>_<date_time>.json
        /matching_<NOCCODE>_<LINENUMNER>_<date_time>.json
```

Where:

- `<user_data_bucket_name>` is the chosen name of the bucket
- `<NOC_CODE>` is the noc code of the operator
- `<LINENUMBER>` is the chosen line number
- `<date_time>` is the UTC date and time

S3 event triggers:

- Files uploaded to the `matching` will trigger the netex convertor lambda via s3 event

## Export paths

New exports use an export name containing the operator, UTC date, timestamp and a UUID, for example
`LNUD_2026_12_10_1796899800000_<uuid>`. Matching data and NeTEx files are stored under
`<NOC>/exports/<export-name>/` in their respective buckets; metadata is stored at
`<NOC>/exports/<export-name>.json`. Older exports retain their existing names.

Cancelling an export deletes its current files but does not stop work already running. A new export
uses a different name so any late files from the cancelled export cannot mix with it.

# Reference data S3 Bucket Path & File path Structure

```
/<ref_data_bucket_name>
  /NOC
    /NOCLines.csv
    /NOCTables.csv
    /PublicName.csv
  /NaPTAN
    /stops.csv
  /TNDS
    /servicereport.csv
    /Y
      /<file_name>.xml
      /<file_name>.xml
      /<file_name>.xml
  /NTPG
    /Localities.csv
    /Districts.csv
```

Where:

- `<ref_data_bucket_name>` is the chosen name of the bucket
- `<file_name>` is the file name received from the FTP site.

S3 event triggers:

- Files uploaded to the `NOC` will trigger the NOC ref-data-uploader lambda via s3 event
- Files uploaded to the `NaPTAN` will trigger the NaPTAN ref-data-uploader lambda via s3 event
- Files uploaded to the `TNDS` will trigger the TNDS ref-data-uploader lambda via s3 event
- Files uploaded to the `NTPG` will trigger the NTPG ref-data-uploader lambda via s3 event
