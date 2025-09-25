const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

const supabase = createClient(
  'https://pnzvvfnzoitmzyyuorwg.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBuenZ2Zm56b2l0bXp5eXVvcndnIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1ODQ2NDYxNiwiZXhwIjoyMDc0MDQwNjE2fQ._S7t9rCDNjRRcuJQj6rIDLu7dduay5R5Uu65qp2sg24'
);

async function checkFigmaTemplatesTable() {
  console.log('🔍 Checking figma_templates table status:\n');
  
  try {
    // First, check if the table exists by trying to query it
    const { data, error, count } = await supabase
      .from('figma_templates')
      .select('*', { count: 'exact' })
      .limit(5);
    
    if (error) {
      if (error.message.includes('does not exist') || error.code === '42P01') {
        console.log('❌ figma_templates table does not exist');
        console.log('🔧 Running migration to create the table...\n');
        
        // Read and execute the migration file
        const migrationPath = path.join(__dirname, 'supabase', 'migrations', '015_create_figma_templates.sql');
        const migrationSQL = fs.readFileSync(migrationPath, 'utf8');
        
        // Remove comments and split into statements
        const statements = migrationSQL
          .split('\n')
          .filter(line => !line.trim().startsWith('--') && !line.trim().startsWith('/*') && !line.trim().startsWith('*') && !line.trim().startsWith('*/'))
          .join('\n')
          .split(';')
          .filter(stmt => stmt.trim().length > 0);
        
        console.log(`📝 Found ${statements.length} SQL statements to execute\n`);
        
        for (let i = 0; i < statements.length; i++) {
          const statement = statements[i].trim();
          if (statement.length === 0) continue;
          
          try {
            console.log(`⏳ Executing statement ${i + 1}/${statements.length}...`);
            const { error: execError } = await supabase.rpc('exec_sql', { sql: statement });
            
            if (execError) {
              console.log(`❌ Error in statement ${i + 1}: ${execError.message}`);
            } else {
              console.log(`✅ Statement ${i + 1} executed successfully`);
            }
          } catch (err) {
            console.log(`💥 Exception in statement ${i + 1}: ${err.message}`);
          }
        }
        
        // Check again after migration
        console.log('\n🔄 Checking table after migration...\n');
        const { data: newData, error: newError, count: newCount } = await supabase
          .from('figma_templates')
          .select('*', { count: 'exact' })
          .limit(5);
          
        if (newError) {
          console.log('❌ Table still not accessible:', newError.message);
        } else {
          console.log(`✅ figma_templates table created successfully!`);
          console.log(`📊 Total records: ${newCount}`);
          if (newData && newData.length > 0) {
            console.log('📋 Sample templates:');
            newData.forEach((template, index) => {
              console.log(`   ${index + 1}. ${template.template_name} (${template.module_name}/${template.function_name})`);
            });
          }
        }
        
      } else {
        console.log(`❌ Error accessing figma_templates: ${error.message}`);
      }
    } else {
      console.log(`✅ figma_templates table exists and is accessible!`);
      console.log(`📊 Total records: ${count}`);
      
      if (data && data.length > 0) {
        console.log('📋 Existing templates:');
        data.forEach((template, index) => {
          console.log(`   ${index + 1}. ${template.template_name} (${template.module_name}/${template.function_name})`);
        });
        
        // Show all modules
        const { data: allData } = await supabase
          .from('figma_templates')
          .select('module_name, function_name, template_name')
          .order('module_name, function_name');
          
        if (allData) {
          console.log('\n📂 All templates by module:');
          const moduleGroups = allData.reduce((acc, template) => {
            if (!acc[template.module_name]) acc[template.module_name] = [];
            acc[template.module_name].push(template);
            return acc;
          }, {});
          
          Object.entries(moduleGroups).forEach(([module, templates]) => {
            console.log(`   📁 ${module}: ${templates.length} templates`);
            templates.forEach(t => {
              console.log(`      - ${t.function_name}: ${t.template_name}`);
            });
          });
        }
      } else {
        console.log('⚠️  Table exists but has no records');
      }
    }
    
  } catch (err) {
    console.log(`💥 Unexpected error: ${err.message}`);
  }
}

checkFigmaTemplatesTable().then(() => {
  console.log('\n✅ Figma templates check complete!');
  process.exit(0);
}).catch(error => {
  console.error('💥 Check failed:', error);
  process.exit(1);
});