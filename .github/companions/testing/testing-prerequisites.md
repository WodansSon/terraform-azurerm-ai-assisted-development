# Shared and scenario-specific prerequisites

This companion illustrates the [testing contract](../../contracts/testing.md).

When selected, read this guide to EOF and verify `TESTING-PREREQUISITES-EOF` as the final marker. Stop if either check fails.

<a name="tests-precheck"></a>

### Shared and scenario-specific prerequisites

Under [TEST-WF-002A], both tests below look up a shared DNS zone. Only the certificate case also consumes a supplied subdomain and certificate. Without those two settings the basic case can still run. Neither test checks global authentication or locations.

```go
func TestAccDomain_basic(t *testing.T) {
	data := acceptance.BuildTestData(t, "azurerm_domain", "test")
	r := DomainResource{}
	r.preCheck(t)

	data.ResourceTest(t, r, []acceptance.TestStep{
		data.ApplyStep(r.basic, r),
		data.ImportStep(),
	})
}

func TestAccDomain_withCertificate(t *testing.T) {
	data := acceptance.BuildTestData(t, "azurerm_domain", "test")
	r := DomainResource{}
	r.preCheckUserManagedCertificate(t)

	data.ResourceTest(t, r, []acceptance.TestStep{
		data.ApplyStep(r.withCertificate, r),
		data.ImportStep(),
	})
}

func (r DomainResource) preCheck(t *testing.T) {
	if os.Getenv("ARM_TEST_DATA_RESOURCE_GROUP") == "" {
		t.Skip("`ARM_TEST_DATA_RESOURCE_GROUP` is required for the shared DNS zone")
	}
	if os.Getenv("ARM_TEST_DNS_ZONE") == "" {
		t.Skip("`ARM_TEST_DNS_ZONE` is required for the shared DNS zone")
	}
}

func (r DomainResource) preCheckUserManagedCertificate(t *testing.T) {
	r.preCheck(t)
	if os.Getenv("ARM_TEST_DNS_SUBDOMAIN_NAME") == "" {
		t.Skip("`ARM_TEST_DNS_SUBDOMAIN_NAME` is required for the certificate test")
	}
	if os.Getenv("ARM_TEST_DNS_CERTIFICATE") == "" {
		t.Skip("`ARM_TEST_DNS_CERTIFICATE` is required for the certificate test")
	}
}
```

These checks establish that the test has its inputs, not that the zone exists or is accessible. The Terraform lookup checks that later. If the test instead provisions its own zone, it needs no external zone settings.

The prerequisite need not identify a remote object. For example, a registration test can depend on account details supplied by the environment. If its constructor already loaded the settings, the receiver checks the same fields the configuration consumes:

```go
func (r RegistrationResource) preCheck(t *testing.T) {
	if r.contactEmail == "" {
		t.Skip("the registration test requires a contact email")
	}
}
```

When changing an unrelated assertion in an older test, leave a working `r.preCheck(t, true)` or shared package helper alone. For a new helper, use the two receiver methods above when the scenarios have different requirements.

<!-- Contract Rule References -->

[TEST-WF-002A]: ../../rules/testing/TEST-WF-002A.md#test-wf-002a

<!-- TESTING-PREREQUISITES-EOF -->
