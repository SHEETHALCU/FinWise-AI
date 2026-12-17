import jenkins.model.*
import hudson.security.*
import org.jenkinsci.plugins.workflow.job.WorkflowJob
import org.jenkinsci.plugins.workflow.cps.CpsFlowDefinition

def instance = Jenkins.getInstance()

if (instance.getSecurityRealm() == null || instance.getSecurityRealm().getClass().name.contains('SecurityRealm$None')) {
  def realm = new HudsonPrivateSecurityRealm(false)
  if (realm.getUser('admin') == null) {
    realm.createAccount('admin', 'admin')
  }
  instance.setSecurityRealm(realm)
  def strategy = new FullControlOnceLoggedInAuthorizationStrategy()
  strategy.setAllowAnonymousRead(false)
  instance.setAuthorizationStrategy(strategy)
}

def jobName = 'FinWise-CI'
def jenkinsfile = new File('/finwise/Jenkinsfile')
if (jenkinsfile.exists() && instance.getItem(jobName) == null) {
  def job = instance.createProject(WorkflowJob, jobName)
  job.description = 'FinWise AI — build and smoke test (see Jenkinsfile)'
  job.setDefinition(new CpsFlowDefinition(jenkinsfile.text, true))
  job.save()
  println "Created pipeline job: ${jobName}"
}

instance.save()